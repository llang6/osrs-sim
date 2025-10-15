import * as THREE from 'three';
import * as helpers from './helpers.js';


export class TOALightningTiles {

    constructor(scene, gameProperties, data, vfx,
        volleySize=3, 
        volleyCooldownTicks=6, 
        individualCooldownTicks=1, 
        warningTimeTicks=3, 
        damageDelayTicks=0, 
        modelChangeTimeTicks=3, 
        coverage=0.9, minDamage=17, maxDamage=27) {

        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.vfx = vfx;
        this.state = 'active';

        this.volleyCooldownTicks = volleyCooldownTicks;
        this.volleySize = volleySize;
        this.individualCooldownTicks = individualCooldownTicks;
        this.warningTimeTicks = warningTimeTicks;
        this.damageDelayTicks = damageDelayTicks;
        this.modelChangeTimeTicks = modelChangeTimeTicks;
        this.coverage = coverage;
        this.minDamage = minDamage;
        this.maxDamage = maxDamage;

        this._scale = 0.03;
        this._offsetModelX = 0;
        this._offsetModelY = 0.1;
        this._offsetModelZ = 0;

        this.tileSets = [];
        this.activeTileObjects = [];
        this.volleyCooldown = 1;
        this.volleyCount = 0;
        this.individualCooldown = 0;

    };

    clear() {

        this.activeTileObjects.forEach((obj) => {
            this.scene.remove(obj.model);
        });

        this.activeTileObjects = [];

    };

    getNewTileSets() {

        let validTiles = helpers.tileSetDiff(
            helpers.tileRange([0, 0], [this.gameProperties.width - 1, this.gameProperties.height - 1]),
            this.gameProperties.blockedTiles
        );

        validTiles = helpers.shuffle(validTiles);

        // if we choose a tile w.p. p 3 times, the total chance it is chosen is:
        // 1 - (1 - p) ^ 3
        // set equal to this.coverage and solve for p
        const p = 1 - Math.pow(1 - this.coverage, 1 / 3);

        // get tile set 1 by choosing randomly
        const tileSet1 = [];
        const remainingTiles1 = [];
        for (let i = 0; i < validTiles.length; i++) {
            if (Math.random() < p) {
                tileSet1.push(validTiles[i]);
            } else {
                remainingTiles1.push(validTiles[i]);
            };
        };
        
        // get tile set 2 by choosing randomly
        const tileSet2 = [];
        const remainingTiles2 = [];
        for (let i = 0; i < remainingTiles1.length; i++) {
            if (Math.random() < p) {
                tileSet2.push(remainingTiles1[i]);
            } else {
                remainingTiles2.push(remainingTiles1[i]);
            };
        };

        // get tile set 3 by choosing randomly
        const tileSet3 = [];
        const remainingTiles3 = [];
        for (let i = 0; i < remainingTiles2.length; i++) {
            if (Math.random() < p) {
                tileSet3.push(remainingTiles2[i]);
            } else {
                remainingTiles3.push(remainingTiles2[i]);
            };
        };

        // deal with unlikely edge cases
        // each set must have at least 1 tile
        if (tileSet1.length + tileSet2.length + tileSet3.length < 3) {
            const n = 3 - (tileSet1.length + tileSet2.length + tileSet3.length);
            for (let i = 0; i < n; i++) {
                tileSet1.push(remainingTiles3.shift());
            };
        };
        while (tileSet1.length === 0 || tileSet2.length === 0 || tileSet3.length === 0) {
            const tileSets = [tileSet1, tileSet2, tileSet3];
            const lengths = tileSets.map(tileSet => tileSet.length);
            const bigSet = tileSets.find(tileSet => tileSet.length === Math.max( ...lengths ));
            const smallSet = tileSets.find(tileSet => tileSet.length === 0);
            smallSet.push(bigSet.shift());
        };

        this.tileSets = [tileSet1, tileSet2, tileSet3];

        // const nTilesTotal = Math.floor(this.coverage * validTiles.length);
        // let nTiles = [Math.floor(nTilesTotal / this.volleySize)];
        // for (let i = 0; i < this.volleySize - 1; i++) {
        //     nTiles.push(
        //         Math.floor(
        //             (nTilesTotal - nTiles.reduce((a, v) => a + v, 0)) / 
        //             (this.volleySize - (i + 1))
        //         )
        //     );
        // };

        // const tileSets = [];
        // let tileSet = [];
        // let iSet = 0;

        // for (let i = 0; i < nTilesTotal; i++) {

        //     tileSet.push(validTiles[i]);

        //     if (tileSet.length === nTiles[iSet]) {
        //         tileSets.push([ ...tileSet ]);
        //         tileSet = [];
        //         iSet ++;
        //     };

        // };

        // this.tileSets = tileSets;

    };

    addNewTileSet(tileSet) {

        for (let tile of tileSet) {
                
            const coords = helpers.tile2WorldCoord(tile, this.gameProperties);    

            // add shadow warning model
            const model = this.vfx.modelMap['vfxShadowWarning']['model'].clone();
            model.position.set(
                coords.x + this._offsetModelX, 
                coords.y + this._offsetModelY, 
                coords.z + this._offsetModelZ
            );
            model.scale.set(this._scale, this._scale, this._scale);
            this.scene.add(model);

            // setup the shadow warning animation
            const mixer = new THREE.AnimationMixer(model);
            let action;
            const animations = this.vfx.modelMap['vfxShadowWarning']['animations'];
            const nameMapping = this.vfx.animationKey['vfxShadowWarning'];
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

            // store tile
            this.activeTileObjects.push({
                'tile': tile,
                'model': model,
                'action': action,
                'clock': new THREE.Clock(),
                'damageTimer': this.warningTimeTicks,
                'modelChangeTimer': this.modelChangeTimeTicks
            });

        };

    };

    update() {

        if (this.state === 'inactive') {return};

        // check if tick changed
        if (this.data.game.tickChange) {
            
            // decrement cooldowns
            this.volleyCooldown --;
            this.individualCooldown --;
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

            // check if it's time to add new tiles
            if (this.volleyCooldown <= 0) {
                this.volleyCount = 0;
                this.volleyCooldown = this.volleyCooldownTicks;
                this.getNewTileSets();
                //this.vfx.soundMap['warden_hiss_1'].currentTime = 0;
                //this.vfx.soundMap['warden_hiss_1'].volume = 0.02;
                //this.vfx.soundMap['warden_hiss_1'].play();
            };

            if (this.tileSets.length && (this.individualCooldown <= 0) && (this.volleyCount < this.volleySize)) {
                this.addNewTileSet(this.tileSets.shift());
                this.volleyCount ++;
                this.individualCooldown = this.individualCooldownTicks;
            };

            // check for damage
            const [x, y] = this.data.player.tilePosition;
            // --- check each tile object
            for (let tileObject of this.activeTileObjects) {
                if (tileObject.damageTimer === 0) {
                    if (tileObject.tile[0] === x && tileObject.tile[1] === y) {
                        const damage = this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
                        if (this.damageDelayTicks === 0) {
                            this.data.player.takeDamage(damage);
                        } else {
                            this.data.requests.queue.push({
                                'fun': () => {
                                    this.data.player.takeDamage(damage);
                                },
                                'timer': this.damageDelayTicks
                            });
                        };
                    };
                };
            };

            // check for model change
            let playSound = false;
            for (let tileObject of this.activeTileObjects) {
                if (tileObject.modelChangeTimer === 0) {
                    playSound = true;

                    // convert model and animation from warning to impact
                    const model = this.vfx.modelMap['vfxLightning']['model'].clone();
                    model.position.set(
                        tileObject.model.position.x,
                        tileObject.model.position.y,
                        tileObject.model.position.z
                    );
                    model.scale.set(this._scale, this._scale, this._scale);
                    this.scene.remove(tileObject.model);
                    this.scene.add(model);
                    tileObject.model = model;
                    // setup the impact animation
                    const mixer = new THREE.AnimationMixer(model);
                    let action;
                    const animations = this.vfx.modelMap['vfxLightning']['animations'];
                    const nameMapping = this.vfx.animationKey['vfxLightning'];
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
                    //action.fadeIn(0.2);
                    //action.fadeOut(0.2);
                    action.play();
                    tileObject.action = action;
                };
            };

            // play the lightning sound
            if (playSound) {
                this.vfx.soundMap['warden_lightning_strike'].currentTime = 0;
                this.vfx.soundMap['warden_lightning_strike'].volume = 0.02;
                this.vfx.soundMap['warden_lightning_strike'].play();
            };
        
        };

        // update VFX
        for (let tileObject of this.activeTileObjects) {
            const delta = tileObject.clock.getDelta();
            tileObject.action.getMixer().update(delta);
        };

    };

};


export class LightningTiles {

    constructor(scene, gameProperties, data, vfx,
        volleyCooldownTicks=6, volleySize=3, individualCooldownTicks=1, warningTimeTicks=2, damageDelayTicks=1, modelChangeTimeTicks=3, 
        coverage=0.2, minDamage=20, maxDamage=30) {

        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.vfx = vfx;

        this.volleyCooldownTicks = volleyCooldownTicks;
        this.volleySize = volleySize;
        this.individualCooldownTicks = individualCooldownTicks;
        this.warningTimeTicks = warningTimeTicks;
        this.damageDelayTicks = damageDelayTicks;
        this.modelChangeTimeTicks = modelChangeTimeTicks;
        this.coverage = coverage;
        this.minDamage = minDamage;
        this.maxDamage = maxDamage;

        this._scale = 0.03;
        this._offsetModelX = 0;
        this._offsetModelY = 0.1;
        this._offsetModelZ = 0;

        this.activeTileObjects = [];
        this.volleyCooldown = 1;
        this.volleyCount = 0;
        this.individualCooldown = 0;
        this.callback = this.vfx.callback ? {...this.vfx.callback, 'counter': -1} : null;

    };

    clear() {

        this.activeTileObjects.forEach((obj) => {
            this.scene.remove(obj.model);
        });

        this.activeTileObjects = [];

    };

    addNewTiles(blockedTiles=[]) {

        for (let i = 0; i < this.gameProperties.height; i++) {
            for (let j = 0; j < this.gameProperties.width; j++) {
                if ((Math.random() < this.coverage) && !helpers.contains(blockedTiles, [i, j])) {
                    const coords = helpers.tile2WorldCoord([i, j], this.gameProperties);                  
                    // add shadow warning model
                    const model = this.vfx.modelMap['vfxShadowWarning']['model'].clone();
                    model.position.set(
                        coords.x + this._offsetModelX, 
                        coords.y + this._offsetModelY, 
                        coords.z + this._offsetModelZ
                    );
                    model.scale.set(this._scale, this._scale, this._scale);
                    this.scene.add(model);
                    // setup the shadow warning animation
                    const mixer = new THREE.AnimationMixer(model);
                    let action;
                    const animations = this.vfx.modelMap['vfxShadowWarning']['animations'];
                    const nameMapping = this.vfx.animationKey['vfxShadowWarning'];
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
                    // store tile
                    this.activeTileObjects.push({
                        'tile': [i, j],
                        'model': model,
                        'action': action,
                        'clock': new THREE.Clock(),
                        'damageTimer': this.warningTimeTicks,
                        'modelChangeTimer': this.modelChangeTimeTicks
                    });
                };
            };
        };

    };

    update() {

        let damage = null;

        // check if tick changed
        if (this.data.game.tickChange) {

            if (this.callback) {
                if (this.callback.counter >= 0) {this.callback.counter ++};
            };
            
            // decrement cooldowns
            this.volleyCooldown --;
            this.individualCooldown --;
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

            // check if it's time to add new tiles
            if (this.volleyCooldown <= 0) {
                this.volleyCount = 0;
                this.volleyCooldown = this.volleyCooldownTicks;

                if (this.callback) {
                    this.callback.counter = 0;
                };
            };

            if (this.callback) {
                if (this.callback.counter === this.callback.delay) {
                    this.callback.fun();
                    this.callback.counter = -1;
                };
            };

            if ((this.individualCooldown <= 0) && (this.volleyCount < this.volleySize)) {
                const blockedTiles1 = this.activeTileObjects.map(t => t.tile);
                const { underTiles } = helpers.getAccessoryTiles(this.data.boss.currentTilePosition, this.data.boss.size);
                this.addNewTiles(blockedTiles1.concat(underTiles));
                this.volleyCount ++;
                this.individualCooldown = this.individualCooldownTicks;
            };

            // check for damage
            const [x, y] = this.data.player.currentTilePosition;
            let tilesDamageThisTick = false;
            // --- check each tile object
            for (let tileObject of this.activeTileObjects) {
                if (tileObject.damageTimer === 0) {
                    tilesDamageThisTick = true;
                    if (tileObject.tile[0] === x && tileObject.tile[1] === y) {
                        damage = {
                            'value': this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1)),
                            'delay': this.damageDelayTicks
                        };
                    };
                };
            };
            // --- also check if you're under boss (looks safe but is not)
            if (tilesDamageThisTick) {
                const { underTiles } = helpers.getAccessoryTiles(this.data.boss.currentTilePosition, this.data.boss.size);
                if (helpers.contains(underTiles, [x, y])) {
                    damage = {
                        'value': this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1)),
                        'delay': this.damageDelayTicks
                    };
                };
            };

            // check for model change
            let playSound = false;
            for (let tileObject of this.activeTileObjects) {
                if (tileObject.modelChangeTimer === 0) {
                    playSound = true;

                    // convert model and animation from warning to impact
                    const model = this.vfx.modelMap['vfxLightning']['model'].clone();
                    model.position.set(
                        tileObject.model.position.x,
                        tileObject.model.position.y,
                        tileObject.model.position.z
                    );
                    model.scale.set(this._scale, this._scale, this._scale);
                    this.scene.remove(tileObject.model);
                    this.scene.add(model);
                    tileObject.model = model;
                    // setup the impact animation
                    const mixer = new THREE.AnimationMixer(model);
                    let action;
                    const animations = this.vfx.modelMap['vfxLightning']['animations'];
                    const nameMapping = this.vfx.animationKey['vfxLightning'];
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
                    //action.fadeIn(0.2);
                    //action.fadeOut(0.2);
                    action.play();
                    tileObject.action = action;
                };
            };

            // play the lightning sound
            if (playSound) {
                this.vfx.soundMap['lightning'].currentTime = 0;
                this.vfx.soundMap['lightning'].volume = 0.02;
                this.vfx.soundMap['lightning'].play();
            };
        
        };

        // update VFX
        for (let tileObject of this.activeTileObjects) {
            const delta = tileObject.clock.getDelta();
            tileObject.action.getMixer().update(delta);
        };

        return damage;

    };

};



