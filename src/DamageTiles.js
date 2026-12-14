import * as THREE from 'three';
import * as helpers from './helpers.js';


export class BabaBoulder {

    _scale = 0.03;

    _offsetX = 0;
    _offsetY = 0.1;
    _offsetZ = 0;

    _animationOffset = 2; // fraction of tick delay

    constructor(caller, scene, gameProperties, data, vfx) {

        this.caller = caller;
        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.vfx = vfx;

        this.activeBoulderTiles = []; // tiles and tick timers
        this.activeBoulderActions = []; // continuous animations

    };

    clear() {
        this.activeBoulderTiles = [];
        this.activeBoulderActions.forEach((ob) => {
            this.scene.remove(ob.a.getRoot());
        });
        this.activeBoulderActions = [];
    };

    addNewBoulder(ticksBeforeDamage=4) {
        // note that damage is calculated before player movement, 
        // so you actually have ticksBeforeDamage - 1 ticks to react

        // play sound
        if (this.vfx.warningSoundName) {
            this.vfx.soundMap[this.vfx.warningSoundName].currentTime = 0;
            this.vfx.soundMap[this.vfx.warningSoundName].volume = 0.02;
            this.vfx.soundMap[this.vfx.warningSoundName].play();
        };

        // get the tile
        const target = this.caller.attackTarget;
        const tile = [ ...target.tilePosition ];

        // push tile for updating!
        this.activeBoulderTiles.push({
            'tile': tile,
            'target': target,
            'timer': ticksBeforeDamage + 1 // +1 b/c timer will immediately decrement in update
        });

        // setup model and animation
        const coords = helpers.tile2WorldCoord(tile, this.gameProperties);
        const model = this.vfx.modelMap[this.vfx.modelName]['model'].clone();
        model.position.set(
            coords.x + this._offsetX, 
            coords.y + this._offsetY, 
            coords.z + this._offsetZ
        );
        model.scale.set(this._scale, this._scale, this._scale);
        const mixer = new THREE.AnimationMixer(model);
        const animations = this.vfx.modelMap[this.vfx.modelName]['animations'];
        const nameMapping = this.vfx.animationKey[this.vfx.modelName];
        let action;
        for (let i = 0; i < animations.length; i++) {
            try {
                const animationName = nameMapping[animations[i].name];
                if (animationName === 'idle') {
                    const animationClip = animations[i];
                    action = mixer.clipAction(animationClip);
                    break;
                };
            }
            catch (error) {
                continue;
            };
        };   
        action.setLoop(THREE.LoopOnce);
        action.play();
        mixer.addEventListener('finished', (e) => {
            this.scene.remove(e.action.getRoot());
        });

        // add to scene and push for updating after a delay (for visual alignment)
        setTimeout(() => {
            this.scene.add(model);
            this.activeBoulderActions.push({
                'a': action,
                'clock': new THREE.Clock()
            });
        }, 1000 * this._animationOffset * this.gameProperties.tickLength);
    };

    update() {
        ///////////////////////
        // tick-by-tick updates
        ///////////////////////

        // check if tick changed
        if (this.data.game.tickChange) {
            // go through each boulder
            this.activeBoulderTiles.forEach((ob) => {
                // decrement timer
                ob.timer --;
                // if timer is at 0...
                if (ob.timer === 0) {
                    // play sound
                    if (this.vfx.damageSoundName) {
                        this.vfx.soundMap[this.vfx.damageSoundName].currentTime = 0;
                        this.vfx.soundMap[this.vfx.damageSoundName].volume = 0.04;
                        this.vfx.soundMap[this.vfx.damageSoundName].play();
                    };
                    // and check for damage
                    if (ob.tile[0] === ob.target.tilePosition[0] && ob.tile[1] === ob.target.tilePosition[1]) {
                        const damage = this.caller.minDamage + Math.floor(Math.random() * (this.caller.maxDamage - this.caller.minDamage + 1));
                        ob.target.takeDamage(damage);
                    };
                };
            });
        };

        //////////////////////
        // continuous updates
        //////////////////////

        // remove expired objects
        this.activeBoulderTiles = this.activeBoulderTiles.filter(ob => ob.timer > 0);
        this.activeBoulderActions = this.activeBoulderActions.filter(ob => ob.a.enabled);

        // animate
        this.activeBoulderActions.forEach((ob) => {
            ob.a.getMixer().update(ob.clock.getDelta());
        });
    };

};


export class ShadowCrash {

    _scale = 0.03;

    _offsetX = 0;
    _offsetY = 0.1;
    _offsetZ = 0;

    _minDamage = 16;
    _maxDamage = 22;

    constructor(caller, scene, gameProperties, data, vfx) {

        this.caller = caller;
        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.vfx = vfx;

        this.activeTiles = []; // tiles and tick timers
        this.activeActions = []; // continuous animations
        this.damageTiles = [];

        this.vertical = {
            'damageSet': [
                [-3, -3], [-2, -3], [-1, -3], [0, -3], [1, -3], [2, -3], [3, -3],
                [-2, -2], [-1, -2], [0, -2], [1, -2], [2, -2],
                [-1, -1], [0, -1], [1, -1], 
                [0, 0],
                [-1, 1], [0, 1], [1, 1],
                [-2, 2], [-1, 2], [0, 2], [1, 2], [2, 2],
                [-3, 3], [-2, 3], [-1, 3], [0, 3], [1, 3], [2, 3], [3, 3]
            ],
            'warningSet': [
                [0, -3], [0, 0], [0, 3]
            ],
            'dodgeSet': [
                [-1, 0], [1, 0]
            ]
        };
        this.horizontal = {
            'damageSet': [
                [-3, -3], [-3, -2], [-3, -1], [-3, 0], [-3, 1], [-3, 2], [-3, 3],
                [-2, -2], [-2, -1], [-2, 0], [-2, 1], [-2, 2],
                [-1, -1], [-1, 0], [-1, 1],
                [0, 0],
                [1, -1], [1, 0], [1, 1],
                [2, -2], [2, -1], [2, 0], [2, 1], [2, 2],
                [3, -3], [3, -2], [3, -1], [3, 0], [3, 1], [3, 2], [3, 3]
            ],
            'warningSet': [
                [-3, 0], [0, 0], [3, 0]
            ],
            'dodgeSet': [
                [0, -1], [0, 1]
            ]
        };
        this.diagonal = {
            'damageSet': [
                [-5, 0],
                [-4, -1], [-4, 0],
                [-3, -2], [-3, -1], [-3, 0], 
                [-2, -3], [-2, -2], [-2, -1], [-2, 0],
                [-1, -4], [-1, -3], [-1, -2], [-1, -1], [-1, 0],
                [0, -5], [0, -4], [0, -3], [0, -2], [0, -1], [0, 0], [0, 1], [0, 2], [0, 3], [0, 4], [0, 5],
                [1, 0], [1, 1], [1, 2], [1, 3], [1, 4],
                [2, 0], [2, 1], [2, 2], [2, 3],
                [3, 0], [3, 1], [3, 2],
                [4, 0], [4, 1],
                [5, 0]
            ],
            'warningSet': [
                [-2, -2], [0, 0], [2, 2]
            ],
            'dodgeSet': [
                [-1, 1], [1, -1]
            ]
        };
    };

    clear() {
        this.activeTiles = [];
        this.activeActions.forEach((ob) => {
            this.scene.remove(ob.a.getRoot());
        });
        this.activeActions = [];
    };

    spawn(tile, direction, ticksBeforeDamage=2) {

        // get the tile sets
        let damageSet;
        let warningSet;
        let dodgeSet;
        switch (direction) {
            case 'Vertical':
                damageSet = this.vertical.damageSet.map((t) => [t[0] + tile[0], t[1] + tile[1]]);
                warningSet = this.vertical.warningSet.map((t) => [t[0] + tile[0], t[1] + tile[1]]);
                dodgeSet = this.vertical.dodgeSet.map((t) => [t[0] + tile[0], t[1] + tile[1]]);
                break;
            case 'Diagonal':
                damageSet = this.diagonal.damageSet.map((t) => [t[0] + tile[0], t[1] + tile[1]]);
                warningSet = this.diagonal.warningSet.map((t) => [t[0] + tile[0], t[1] + tile[1]]);
                dodgeSet = this.diagonal.dodgeSet.map((t) => [t[0] + tile[0], t[1] + tile[1]]);
                break;
            case 'Horizontal':
                damageSet = this.horizontal.damageSet.map((t) => [t[0] + tile[0], t[1] + tile[1]]);
                warningSet = this.horizontal.warningSet.map((t) => [t[0] + tile[0], t[1] + tile[1]]);
                dodgeSet = this.horizontal.dodgeSet.map((t) => [t[0] + tile[0], t[1] + tile[1]]);
                break;
        };

        // push for updating
        warningSet.forEach((t) => {
            if (helpers.isValidTile(t, this.gameProperties)) {
                this.activeTiles.push({
                    'tile': t,
                    'type': 'damage',
                    'warningAnimation': true,
                    'timer': ticksBeforeDamage + 1 // +1 b/c timer will immediately decrement in update
                });
            };
        });
        dodgeSet.forEach((t) => {
            if (helpers.isValidTile(t, this.gameProperties)) {
                this.activeTiles.push({
                    'tile': t,
                    'type': 'dodge',
                    'warningAnimation': false,
                    'timer': ticksBeforeDamage + 1 // +1 b/c timer will immediately decrement in update
                });
            };
        });
        damageSet.forEach((t) => {
            if (helpers.isValidTile(t, this.gameProperties)) {
                this.activeTiles.push({
                    'tile': t,
                    'type': 'damage',
                    'warningAnimation': false,
                    'timer': ticksBeforeDamage + 2 // +1 b/c timer will immediately decrement in update
                });
            };
        });
        
        // setup model and animation
        warningSet.forEach((t) => {
            const coords = helpers.tile2WorldCoord(t, this.gameProperties);
            const model = this.vfx.modelMap[this.vfx.modelName]['model'].clone();
            model.position.set(
                coords.x + this._offsetX, 
                coords.y + this._offsetY, 
                coords.z + this._offsetZ
            );
            model.scale.set(this._scale, this._scale, this._scale);
            const mixer = new THREE.AnimationMixer(model);
            const animations = this.vfx.modelMap[this.vfx.modelName]['animations'];
            const nameMapping = this.vfx.animationKey[this.vfx.modelName];
            let action;
            for (let i = 0; i < animations.length; i++) {
                try {
                    const animationName = nameMapping[animations[i].name];
                    if (animationName === 'idle') {
                        const animationClip = animations[i];
                        action = mixer.clipAction(animationClip);
                        break;
                    };
                }
                catch (error) {
                    continue;
                };
            };   
            action.setLoop(THREE.LoopOnce);
            action.play();
            mixer.addEventListener('finished', (e) => {
                this.scene.remove(e.action.getRoot());
            });
            this.scene.add(model);
            this.activeActions.push({
                'a': action,
                'clock': new THREE.Clock()
            });
        });
        
    };


    update() {
        ///////////////////////
        // tick-by-tick updates
        ///////////////////////

        // check if tick changed
        if (this.data.game.tickChange) {
            // go through each tile
            this.activeTiles.forEach((ob) => {
                // decrement timer
                ob.timer --;
                // if timer is at 0...
                if (ob.timer === 0) {

                    if (ob.type === 'damage' && !ob.warningAnimation) {
                        setTimeout(() => {
                            const coords = helpers.tile2WorldCoord(ob.tile, this.gameProperties);
                            const model = this.vfx.modelMap[this.vfx.modelName]['model'].clone();
                            model.position.set(
                                coords.x + this._offsetX, 
                                coords.y + this._offsetY, 
                                coords.z + this._offsetZ
                            );
                            model.scale.set(this._scale, this._scale, this._scale);
                            const mixer = new THREE.AnimationMixer(model);
                            const animations = this.vfx.modelMap[this.vfx.modelName]['animations'];
                            const nameMapping = this.vfx.animationKey[this.vfx.modelName];
                            let action;
                            for (let i = 0; i < animations.length; i++) {
                                try {
                                    const animationName = nameMapping[animations[i].name];
                                    if (animationName === 'idle') {
                                        const animationClip = animations[i];
                                        action = mixer.clipAction(animationClip);
                                        break;
                                    };
                                }
                                catch (error) {
                                    continue;
                                };
                            };   
                            action.setLoop(THREE.LoopOnce);
                            action.play();
                            mixer.setTime(3 * this.gameProperties.tickLength);
                            mixer.addEventListener('finished', (e) => {
                                this.scene.remove(e.action.getRoot());
                            });
                            this.scene.add(model);
                            this.activeActions.push({
                                'a': action,
                                'clock': new THREE.Clock()
                            });
                        }, 1000 * this.gameProperties.tickLength);
                    };

                    // check for damage
                    const playerTile = this.caller.attackTarget.tilePosition;
                    if (ob.tile[0] === playerTile[0] && ob.tile[1] === playerTile[1]) {
                        if (ob.type === 'damage') {
                            const damage = this._minDamage + Math.floor(Math.random() * (this._maxDamage - this._minDamage + 1));
                            console.log('You were hit by a fireball.');
                            this.data.requests.queue.push({
                                'fun': () => {
                                    this.caller.attackTarget.takeDamage(damage);
                                },
                                'timer': 1
                            });
                        }
                        else if (ob.type === 'dodge') {
                            console.log('You perfectly dodged the fireball.');
                            if (this.caller.attackTarget.attackTimer > 0) {
                                this.caller.attackTarget.attackTimer --;
                            };
                        };
                    };
                };
            });
        };

        //////////////////////
        // continuous updates
        //////////////////////

        // remove expired objects
        this.activeTiles = this.activeTiles.filter(ob => ob.timer > 0);
        this.activeActions = this.activeActions.filter(ob => ob.a.enabled);

        // animate
        this.activeActions.forEach((ob) => {
            ob.a.getMixer().update(ob.clock.getDelta());
        });
    };

};


export class Waves {


    _scale = 0.03;

    _offsetX = 0;
    _offsetY = 0.1;
    _offsetZ = 0;

    _minDamage = 16;
    _maxDamage = 22;


    constructor(caller, scene, gameProperties, data, vfx) {

        this.caller = caller;
        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.vfx = vfx;

        this.activeActions = []; // continuous animations
        // this.damagingTiles = [];
        
    };


    clear() {
        this.activeActions.forEach((ob) => {
            this.scene.remove(ob.a.getRoot());
        });
        this.activeActions = [];
    };


    branchFromRoot(root) {
        const branch = [];
        for (let i = 0; i <= 20; i++) {
            branch.push([root[0] - i, root[1] - i]);
            branch.push([root[0] - i, root[1] + i]);
            branch.push([root[0] + i, root[1] - i]);
            branch.push([root[0] + i, root[1] + i]);
        };
        return branch;
    };


    spawn() {

        // add new X tile set from root
        const rootTile = [13, 33];
        const branch = this.branchFromRoot(rootTile);

        // setup model and animation
        branch.forEach((t) => {
            const coords = helpers.tile2WorldCoord(t, this.gameProperties);
            const model = this.vfx.modelMap[this.vfx.modelName]['model'].clone();
            model.position.set(
                coords.x + this._offsetX, 
                coords.y + this._offsetY, 
                coords.z + this._offsetZ
            );
            model.scale.set(this._scale, this._scale, this._scale);
            const mixer = new THREE.AnimationMixer(model);
            const animations = this.vfx.modelMap[this.vfx.modelName]['animations'];
            const nameMapping = this.vfx.animationKey[this.vfx.modelName];
            let action;
            for (let i = 0; i < animations.length; i++) {
                try {
                    const animationName = nameMapping[animations[i].name];
                    if (animationName === 'idle') {
                        const animationClip = animations[i];
                        action = mixer.clipAction(animationClip);
                        break;
                    };
                }
                catch (error) {
                    continue;
                };
            };   
            action.play();
            this.scene.add(model);
            model.visibile = helpers.isValidTile(t, this.gameProperties);
            this.activeActions.push({
                'a': action,
                'm': model,
                'clock': new THREE.Clock(),
                'tile': t,
                'timer': 0
            });
        });

    };


    update() {
        ///////////////////////
        // tick-by-tick updates
        ///////////////////////

        // check if tick changed
        if (this.data.game.tickChange) {

            // // clear drawing
            // this.damagingTiles.forEach((t) => this.scene.remove(t));

            // go through each tile
            let allDamageTiles = [];
            this.activeActions.forEach((ob) => {
                // increment age counter
                ob.timer ++;
                // move tile
                ob.tile = [ob.tile[0], ob.tile[1] - 2];
                // get damage tiles
                const damageTiles = [
                    [ob.tile[0], ob.tile[1] - 2],
                    [ob.tile[0], ob.tile[1] - 3]
                ];
                allDamageTiles = [...allDamageTiles, ...damageTiles];
            });

            // // draw
            // allDamageTiles.forEach((t) => {
            //     const coords = helpers.tile2WorldCoord(t, this.gameProperties);
            //     const geo = new THREE.PlaneGeometry(this.gameProperties.tileSize, this.gameProperties.tileSize);
            //     const material = new THREE.MeshPhongMaterial({color: new THREE.Color(0x000000)});
            //     const model = new THREE.Mesh(geo, material);
            //     model.position.set(coords.x, coords.y + 0.01, coords.z);
            //     model.rotation.x = -0.5 * Math.PI;
            //     this.scene.add(model);
            //     this.damagingTiles.push(model);
            // });

            // check for damage
            const playerTile = this.caller.attackTarget.tilePosition;
            if (helpers.contains(allDamageTiles, playerTile)) {
                const damage = this._minDamage + Math.floor(Math.random() * (this._maxDamage - this._minDamage + 1));
                console.log('You were hit by a shadow wall.');
                this.data.requests.queue.push({
                    'fun': () => {
                        this.caller.attackTarget.takeDamage(damage);
                        this.caller.attackTarget.setProtectionPrayer(null);
                        this.data.requests.protectionPrayer = null;
                    },
                    'timer': 1
                });
            };

        };

        //////////////////////
        // continuous updates
        //////////////////////

        // remove expired objects
        this.activeActions.forEach((ob) => {
            if (ob.timer >= 23) {
                this.scene.remove(ob.m);
            };
        });
        this.activeActions = this.activeActions.filter(ob => ob.timer < 23);

        // animate
        this.activeActions.forEach((ob) => {
            // change position based on time
            let coords;
            if (this.data.game.accumulation > this.gameProperties.tickLength / 2) {
                const tile = [ob.tile[0], ob.tile[1] - 1];
                ob.m.visible = helpers.isValidTile(tile, this.gameProperties);
                coords = helpers.tile2WorldCoord(tile, this.gameProperties);
            }
            else {
                ob.m.visible = helpers.isValidTile(ob.tile, this.gameProperties);
                coords = helpers.tile2WorldCoord(ob.tile, this.gameProperties);
            };
            ob.m.position.set(
                coords.x + this._offsetX, 
                coords.y + this._offsetY, 
                coords.z + this._offsetZ
            );
            ob.a.getMixer().update(ob.clock.getDelta());
        });
    };

};

export class DamageTiles {

    constructor(scene, gameProperties, data, vfx, 
        minDamage=30, maxDamage=40) {

        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.vfx = vfx;

        this.minDamage = minDamage;
        this.maxDamage = maxDamage;

        this._scale = 0.03;
        this._offsetModelX = 0;
        this._offsetModelY = 0.1;
        this._offsetModelZ = 0;

        this.activeTileObjects = [];

    };

    addNewTiles(tiles, warningTimeTicks=2, modelChangeTimeTicks=3, damageDelayTimeTicks=1) {

        if (this.vfx.warningSoundName) {
            this.vfx.soundMap[this.vfx.warningSoundName].currentTime = 0;
            this.vfx.soundMap[this.vfx.warningSoundName].volume = 0.02;
            this.vfx.soundMap[this.vfx.warningSoundName].play();
        };

        for (let tile of tiles) {
            const coords = helpers.tile2WorldCoord(tile, this.gameProperties);                  
            // add warning model and animation
            let model;
            let action;
            if (this.vfx.warningModelName) {
                model = this.vfx.modelMap[this.vfx.warningModelName]['model'].clone();
                model.position.set(
                    coords.x + this._offsetModelX, 
                    coords.y + this._offsetModelY, 
                    coords.z + this._offsetModelZ
                );
                model.scale.set(this._scale, this._scale, this._scale);
                this.scene.add(model);

                const mixer = new THREE.AnimationMixer(model);
                const animations = this.vfx.modelMap[this.vfx.warningModelName]['animations'];
                const nameMapping = this.vfx.animationKey[this.vfx.warningModelName];
                for (let i = 0; i < animations.length; i++) {
                    try {
                        const animationName = nameMapping[animations[i].name];
                        if (animationName === 'idle') {
                            const animationClip = animations[i];
                            action = mixer.clipAction(animationClip);
                            break;
                        };
                    }
                    catch (error) {
                        continue;
                    };
                };   
                action.setLoop(THREE.LoopOnce);
                action.clampWhenFinished = true;
                action.setEffectiveTimeScale(1.5); // would require adjusting if tickLength is changed
                action.play();
            };
            // store tile
            this.activeTileObjects.push({
                'tile': tile,
                'model': model,
                'action': action,
                'clock': new THREE.Clock(),
                'damageTimer': warningTimeTicks,
                'damageDelay': damageDelayTimeTicks,
                'modelChangeTimer': modelChangeTimeTicks
            });
        };

    };

    update() {

        // check if tick changed
        if (this.data.game.tickChange) {
            
            // decrement cooldowns
            this.activeTileObjects.forEach((t) => {
                t.damageTimer --;
                t.modelChangeTimer --;
            });

            // remove tiles as necessary
            let newActiveTileObjects = [];
            for (let tileObject of this.activeTileObjects) {
                if (tileObject.modelChangeTimer === -1) {
                    this.scene.remove(tileObject.model);
                } else {
                    newActiveTileObjects.push(tileObject);
                };
            };
            this.activeTileObjects = newActiveTileObjects;

            // check for damage tick
            if (this.activeTileObjects.some(t => t.damageTimer === 0)) {

                // --- check for damage
                const damageObjects = this.activeTileObjects.filter(t => t.damageTimer === 0);
                const damageDelay = damageObjects[0].damageDelay;
                const damageTiles = damageObjects.map(t => t.tile);
                const { underTiles } = helpers.getAccessoryTiles(this.data.boss.tilePosition, this.data.boss.size, this.gameProperties);
                if (helpers.contains(damageTiles.concat(underTiles), this.data.player.tilePosition)) {
                    const damage = this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
                    this.data.requests.queue.push({
                        'fun': () => {
                            this.data.player.takeDamage(damage)
                        },
                        'timer': damageDelay
                    });
                };

            };

            // convert models and animations from warning to impact
            if (this.activeTileObjects.some(t => t.modelChangeTimer === 0)) {

                this.activeTileObjects.forEach((t) => {
                    if (t.modelChangeTimer === 0) {
                        let model;
                        let action;
                        if (this.vfx.damageModelName) {
                            model = this.vfx.modelMap[this.vfx.damageModelName]['model'].clone();
                            if (t.model) {
                                model.position.set(t.model.position.x, t.model.position.y, t.model.position.z);
                                this.scene.remove(t.model);
                            }
                            else {
                                const coords = helpers.tile2WorldCoord(t.tile, this.gameProperties);                  
                                model.position.set(
                                    coords.x + this._offsetModelX, 
                                    coords.y + this._offsetModelY, 
                                    coords.z + this._offsetModelZ
                                );
                            };
                            model.scale.set(this._scale, this._scale, this._scale);
                            this.scene.add(model);
                            t.model = model;
                            // setup the impact animation
                            const mixer = new THREE.AnimationMixer(model);
                            const animations = this.vfx.modelMap[this.vfx.damageModelName]['animations'];
                            const nameMapping = this.vfx.animationKey[this.vfx.damageModelName];
                            for (let i = 0; i < animations.length; i++) {
                                try {
                                    const animationName = nameMapping[animations[i].name];
                                    if (animationName === 'idle') {
                                        const animationClip = animations[i];
                                        action = mixer.clipAction(animationClip);
                                        break;
                                    };
                                }
                                catch (error) {
                                    continue;
                                };
                            };   
                            action.setLoop(THREE.LoopOnce);
                            action.setDuration(this.gameProperties.tickLength);
                            action.play();
                            t.action = action;
                        };
                    };
                });

                if (this.vfx.damageSoundName) {
                    this.vfx.soundMap[this.vfx.damageSoundName].currentTime = 0;
                    this.vfx.soundMap[this.vfx.damageSoundName].volume = 0.02;
                    this.vfx.soundMap[this.vfx.damageSoundName].play();
                };

            };

        };

        // update VFX
        this.activeTileObjects.forEach((t) => {
            const delta = t.clock.getDelta();
            if (t.action) {
                t.action.getMixer().update(delta);
            };
        });

    };

};


export class GenericDamageTiles {

    constructor(scene, gameProperties, data) {

        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;

        this.activeTileObjects = [];

    };

    addNewTiles(tiles, ticksBeforeDamageCheck=2, damageCheckAfterMovement=False, ticksBeforeDamageRender=1, ) {

        if (this.vfx.warningSoundName) {
            this.vfx.soundMap[this.vfx.warningSoundName].currentTime = 0;
            this.vfx.soundMap[this.vfx.warningSoundName].volume = 0.02;
            this.vfx.soundMap[this.vfx.warningSoundName].play();
        };

        for (let tile of tiles) {
            const coords = helpers.tile2WorldCoord(tile, this.gameProperties);                  
            // add warning model and animation
            let model;
            let action;
            if (this.vfx.warningModelName) {
                model = this.vfx.modelMap[this.vfx.warningModelName]['model'].clone();
                model.position.set(
                    coords.x + this._offsetModelX, 
                    coords.y + this._offsetModelY, 
                    coords.z + this._offsetModelZ
                );
                model.scale.set(this._scale, this._scale, this._scale);
                this.scene.add(model);

                const mixer = new THREE.AnimationMixer(model);
                const animations = this.vfx.modelMap[this.vfx.warningModelName]['animations'];
                const nameMapping = this.vfx.animationKey[this.vfx.warningModelName];
                for (let i = 0; i < animations.length; i++) {
                    try {
                        const animationName = nameMapping[animations[i].name];
                        if (animationName === 'idle') {
                            const animationClip = animations[i];
                            action = mixer.clipAction(animationClip);
                            break;
                        };
                    }
                    catch (error) {
                        continue;
                    };
                };   
                action.setLoop(THREE.LoopOnce);
                action.clampWhenFinished = true;
                action.setEffectiveTimeScale(1.5); // would require adjusting if tickLength is changed
                action.play();
            };
            // store tile
            this.activeTileObjects.push({
                'tile': tile,
                'model': model,
                'action': action,
                'clock': new THREE.Clock(),
                'damageTimer': warningTimeTicks,
                'damageDelay': damageDelayTimeTicks,
                'modelChangeTimer': modelChangeTimeTicks
            });
        };

    };

    update() {

        // check if tick changed
        if (this.data.game.tickChange) {
            
            // decrement cooldowns
            this.activeTileObjects.forEach((t) => {
                t.damageTimer --;
                t.modelChangeTimer --;
            });

            // remove tiles as necessary
            let newActiveTileObjects = [];
            for (let tileObject of this.activeTileObjects) {
                if (tileObject.modelChangeTimer === -1) {
                    this.scene.remove(tileObject.model);
                } else {
                    newActiveTileObjects.push(tileObject);
                };
            };
            this.activeTileObjects = newActiveTileObjects;

            // check for damage tick
            if (this.activeTileObjects.some(t => t.damageTimer === 0)) {

                // --- check for damage
                const damageObjects = this.activeTileObjects.filter(t => t.damageTimer === 0);
                const damageDelay = damageObjects[0].damageDelay;
                const damageTiles = damageObjects.map(t => t.tile);
                const { underTiles } = helpers.getAccessoryTiles(this.data.boss.tilePosition, this.data.boss.size, this.gameProperties);
                if (helpers.contains(damageTiles.concat(underTiles), this.data.player.tilePosition)) {
                    const damage = this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
                    this.data.requests.queue.push({
                        'fun': () => {
                            this.data.player.takeDamage(damage)
                        },
                        'timer': damageDelay
                    });
                };

            };

            // convert models and animations from warning to impact
            if (this.activeTileObjects.some(t => t.modelChangeTimer === 0)) {

                this.activeTileObjects.forEach((t) => {
                    if (t.modelChangeTimer === 0) {
                        let model;
                        let action;
                        if (this.vfx.damageModelName) {
                            model = this.vfx.modelMap[this.vfx.damageModelName]['model'].clone();
                            if (t.model) {
                                model.position.set(t.model.position.x, t.model.position.y, t.model.position.z);
                                this.scene.remove(t.model);
                            }
                            else {
                                const coords = helpers.tile2WorldCoord(t.tile, this.gameProperties);                  
                                model.position.set(
                                    coords.x + this._offsetModelX, 
                                    coords.y + this._offsetModelY, 
                                    coords.z + this._offsetModelZ
                                );
                            };
                            model.scale.set(this._scale, this._scale, this._scale);
                            this.scene.add(model);
                            t.model = model;
                            // setup the impact animation
                            const mixer = new THREE.AnimationMixer(model);
                            const animations = this.vfx.modelMap[this.vfx.damageModelName]['animations'];
                            const nameMapping = this.vfx.animationKey[this.vfx.damageModelName];
                            for (let i = 0; i < animations.length; i++) {
                                try {
                                    const animationName = nameMapping[animations[i].name];
                                    if (animationName === 'idle') {
                                        const animationClip = animations[i];
                                        action = mixer.clipAction(animationClip);
                                        break;
                                    };
                                }
                                catch (error) {
                                    continue;
                                };
                            };   
                            action.setLoop(THREE.LoopOnce);
                            action.setDuration(this.gameProperties.tickLength);
                            action.play();
                            t.action = action;
                        };
                    };
                });

                if (this.vfx.damageSoundName) {
                    this.vfx.soundMap[this.vfx.damageSoundName].currentTime = 0;
                    this.vfx.soundMap[this.vfx.damageSoundName].volume = 0.02;
                    this.vfx.soundMap[this.vfx.damageSoundName].play();
                };

            };

        };

        // update VFX
        this.activeTileObjects.forEach((t) => {
            const delta = t.clock.getDelta();
            if (t.action) {
                t.action.getMixer().update(delta);
            };
        });

    };

};



