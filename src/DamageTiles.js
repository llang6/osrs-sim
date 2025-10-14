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



