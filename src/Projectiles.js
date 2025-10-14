import * as THREE from 'three';


export class Projectiles {

    constructor(scene, gameProperties, data, model0, model1, vfx,
        volleyCooldownTicks=8, volleySize=3, individualCooldownTicks=1, travelTimeTicks=4, minDamage=20, maxDamage=30) {

        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.model0 = model0;
        this.model1 = model1;
        this.vfx = vfx;

        this.volleyCooldownTicks = volleyCooldownTicks;
        this.volleySize = volleySize;
        this.individualCooldownTicks = individualCooldownTicks;
        this.travelTimeTicks = travelTimeTicks;
        this.minDamage = minDamage;
        this.maxDamage = maxDamage;

        this._scale = 0.01;
        this._offsetSourceY = 6;
        this._offsetSourceX = -1;
        this._offsetSourceZ = -3;
        this._offsetTargetY = -1;
        this._offsetTargetX = 0;
        this._offsetTargetZ = -4;

        this.activeProjectiles = [];
        this.volleyCooldown = 1;
        this.volleyCount = 0;
        this.individualCooldown = 0;
        this.callback = this.vfx.callback ? {...this.vfx.callback, 'counter': -1} : null;

    };

    clear() {

        this.activeProjectiles.forEach((p) => {
            this.scene.remove(p.model);
        });

        this.activeProjectiles = [];

    };

    addNewProjectile() {

        const damageType = ['Magic', 'Ranged', 'Melee'][Math.floor(3 * Math.random())];

        const modelName = `vfx${damageType}Projectile`;
        const model = this.vfx.modelMap[modelName]['model'].clone();
        const initPosition = this.model0.position.clone();
        initPosition.y += this._offsetSourceY;
        initPosition.x += this._offsetSourceX;
        initPosition.z += this._offsetSourceZ;
        model.position.set(initPosition.x, initPosition.y, initPosition.z);
        model.scale.set(this._scale, this._scale, this._scale);
        this.scene.add(model);
        
        this.vfx.soundMap['projectileShoot'].currentTime = 0;
        this.vfx.soundMap['projectileShoot'].volume = 0.2;
        this.vfx.soundMap['projectileShoot'].play();

        const mixer = new THREE.AnimationMixer(model);
        let action;
        const animations = this.vfx.modelMap[modelName]['animations'];
        const nameMapping = this.vfx.animationKey[modelName];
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
        action.fadeIn(this.gameProperties.tickLength / 6);
        action.play();
                        
        this.activeProjectiles.push({
            'model': model,
            'action': action,
            'clock': new THREE.Clock(),
            'damageTimer': this.travelTimeTicks,
            'damageType': damageType
        });
                
    };

    update() {

        let damage = null;

        // check if tick changed
        if (this.data.game.tickChange) {

            if (this.callback) {
                if (this.callback.counter >= 0) {
                    this.callback.counter ++;
                };
            };
            
            // decrement cooldowns
            this.volleyCooldown --;
            this.individualCooldown --;
            this.activeProjectiles.forEach((p) => {
                p.damageTimer --;
            });

            // check if it's time to add a new projectile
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
                this.addNewProjectile();
                this.volleyCount ++;
                this.individualCooldown = this.individualCooldownTicks;
            };

            // check for damage
            this.activeProjectiles.forEach((p) => {
                if (p.damageTimer === 0) {
                    this.vfx.soundMap['projectileImpact'].currentTime = 0;
                    this.vfx.soundMap['projectileImpact'].volume = 0.2;
                    this.vfx.soundMap['projectileImpact'].play();
                    damage = {'value': 0, 'delay': 0};
                    if (!(this.data.player.protectionPrayer === p.damageType)) {
                        damage = {
                            'value': this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1)),
                            'delay': 0
                        };
                    };

                    // convert model and animation from warning to impact
                    if (this.vfx.modelMap[`vfx${p.damageType}ProjectileImpact`]) {
                        const model = this.vfx.modelMap[`vfx${p.damageType}ProjectileImpact`]['model'].clone();
                        model.position.set(p.model.position.x, p.model.position.y, p.model.position.z);
                        model.scale.set(this._scale, this._scale, this._scale);
                        this.scene.remove(p.model);
                        this.scene.add(model);
                        p.model = model;
                        // setup the impact animation
                        const mixer = new THREE.AnimationMixer(model);
                        let action;
                        const animations = this.vfx.modelMap[`vfx${p.damageType}ProjectileImpact`]['animations'];
                        const nameMapping = this.vfx.animationKey[`vfx${p.damageType}ProjectileImpact`];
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
                        p.action = action;
                    };
                };
            });
        
        };

        // update VFX and remove as necessary
        let newActiveProjectiles = [];
        for (let projectile of this.activeProjectiles) {
            const delta = projectile.clock.getDelta();
            let newPosition = this.model1.position.clone();
            newPosition.y += this._offsetTargetY;
            newPosition.x += this._offsetTargetX;
            newPosition.z += this._offsetTargetZ;
            if (projectile.damageTimer !== 0) {
                const dr = newPosition.sub(projectile.model.position.clone());
                const scaleFactor = delta / Math.max(this.gameProperties.tickLength * this.travelTimeTicks - projectile.clock.getElapsedTime(), delta);
                newPosition = projectile.model.position.clone().addScaledVector(dr, scaleFactor);
            };
            projectile.model.position.set(newPosition.x, newPosition.y, newPosition.z);
            projectile.action.getMixer().update(delta);
            if (projectile.damageTimer === -1) {
                this.scene.remove(projectile.model);
            } else {
                newActiveProjectiles.push(projectile);
            };
        };
        this.activeProjectiles = newActiveProjectiles;

        return damage;

    };

};


export class ZebakProjectiles {

    // constants for alignment
    _scale = 0.02;

    _offsetSourceX = 4;
    _offsetSourceY = 0;
    _offsetSourceZ = 6;

    _intermediatePosition = new THREE.Vector3(-20, 15, 10);

    _offsetTargetX = 0;
    _offsetTargetY = 0;
    _offsetTargetZ = 0;

    constructor(caller, scene, gameProperties, data, vfx) {

        this.caller = caller;
        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.vfx = vfx;

        this.activeProjectiles = [];
        this.tempMixerActions = [];

    };

    clear() {

        this.activeProjectiles.forEach((p) => {
            this.scene.remove(p.model);
        });
        this.activeProjectiles = [];

        this.tempMixerActions.forEach(ob => this.scene.remove(ob.a.getRoot()));
        this.tempMixerActions = [];

    };

    addNewProjectile(damageType, ticksPreProjectileTravel=2, ticksProjectileTravel=2) {

        // get the target
        const target = this.caller.attackTarget;

        // get names
        const preProjectileName = `vfxZebakProjectile${damageType}Initial`;
        const explosionName = `vfxZebakProjectile${damageType}Break`;
        const projectileName = `vfxZebakProjectile${damageType}`;
        const impactName = null;

        // load the pre-projectile model
        const model = this.vfx.modelMap[preProjectileName]['model'].clone();
        const initPosition = this.caller.hull.position.clone();
        initPosition.x += this._offsetSourceX;
        initPosition.y += this._offsetSourceY;
        initPosition.z += this._offsetSourceZ;
        model.position.set(initPosition.x, initPosition.y, initPosition.z);
        model.scale.set(this._scale, this._scale, this._scale);
        this.scene.add(model);

        // load the pre-projectile animations
        const mixer = new THREE.AnimationMixer(model);
        let action;
        const animations = this.vfx.modelMap[preProjectileName]['animations'];
        const nameMapping = this.vfx.animationKey[preProjectileName];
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
                        
        // push for updating!
        this.activeProjectiles.push({
            'model': model,
            'action': action,
            'clock': new THREE.Clock(),
            'timer': ticksPreProjectileTravel + 1, // initial +1 b/c timer will immediately decrement in update 
            'ticksPreProjectileTravel': ticksPreProjectileTravel,
            'ticksProjectileTravel': ticksProjectileTravel,
            'r0': model.position.clone(),
            'target': target,
            'preProjectileName': preProjectileName,
            'explosionName': explosionName,
            'projectileName': projectileName,
            'impactName': impactName,
            'state': 'preProjectile',
            'damageType': damageType
        });
                
    };

    update() {

        ///////////////////////
        // tick-by-tick updates
        ///////////////////////

        if (this.data.game.tickChange) {
            // check each active projectile
            this.activeProjectiles.forEach((p) => {
                // decrement timer
                p.timer --;
                // if timer hits 0, do something
                if (p.timer === 0) {
                    if (p.state === 'preProjectile') {
                        // change from pre-projectile to projectile
                        // --- model
                        const newModel = this.vfx.modelMap[p.projectileName]['model'].clone();
                        newModel.position.set( ...this._intermediatePosition );
                        newModel.scale.set(this._scale, this._scale, this._scale);
                        this.scene.remove(p.model);
                        this.scene.add(newModel);
                        p.model = newModel;
                        // --- animation
                        const newMixer = new THREE.AnimationMixer(newModel);
                        let newAction;
                        const newAnimations = this.vfx.modelMap[p.projectileName]['animations'];
                        const newNameMapping = this.vfx.animationKey[p.projectileName];
                        for (let i = 0; i < newAnimations.length; i++) {
                            try {
                                const animationName = newNameMapping[newAnimations[i].name];
                                if (animationName === 'idle') {
                                    const animationClip = newAnimations[i];
                                    newAction = newMixer.clipAction(animationClip);
                                    break;
                                };
                            }
                            catch (error) {
                                continue;
                            };
                        };   
                        newAction.play();
                        p.action = newAction;
                        // also play temporary transition effect
                        // --- model
                        const explosionModel = this.vfx.modelMap[p.explosionName]['model'].clone();
                        explosionModel.position.set( ...this._intermediatePosition );
                        explosionModel.scale.set(this._scale, this._scale, this._scale);
                        this.scene.add(explosionModel);
                        // --- animation
                        const explosionMixer = new THREE.AnimationMixer(explosionModel);
                        let explosionAction;
                        const explosionAnimations = this.vfx.modelMap[p.explosionName]['animations'];
                        const explosionNameMapping = this.vfx.animationKey[p.explosionName];
                        for (let i = 0; i < explosionAnimations.length; i++) {
                            try {
                                const animationName = explosionNameMapping[explosionAnimations[i].name];
                                if (animationName === 'idle') {
                                    const animationClip = explosionAnimations[i];
                                    explosionAction = explosionMixer.clipAction(animationClip);
                                    break;
                                };
                            }
                            catch (error) {
                                continue;
                            };
                        };   
                        // --- play once and delete
                        explosionAction.setLoop(THREE.LoopOnce);
                        explosionAction.play();
                        explosionMixer.addEventListener('finished', (e) => {
                            this.scene.remove(e.action.getRoot());
                        });
                        this.tempMixerActions.push({'a': explosionAction, 'clock': new THREE.Clock()});
                        // update data
                        p.clock = new THREE.Clock();
                        p.timer = p.ticksProjectileTravel;
                        p.state = 'projectile';
                    }
                    else if (p.state === 'projectile') {
                        // remove projectile model
                        this.scene.remove(p.model);
                        // change to impact model if available
                        if (p.impactName) {
                            // --- model
                            const newModel = this.vfx.modelMap[p.impactName]['model'].clone();
                            const pos = p.target.hull.position;
                            pos.x += this._offsetTargetX;
                            pos.y += this._offsetTargetY;
                            pos.z += this._offsetTargetZ;
                            newModel.position.set( ...pos );
                            newModel.scale.set(this._scale, this._scale, this._scale);
                            this.scene.add(newModel);
                            p.model = newModel;
                            // --- animation
                            const newMixer = new THREE.AnimationMixer(newModel);
                            let newAction;
                            const newAnimations = this.vfx.modelMap[p.impactName]['animations'];
                            const newNameMapping = this.vfx.animationKey[p.impactName];
                            for (let i = 0; i < newAnimations.length; i++) {
                                try {
                                    const animationName = newNameMapping[newAnimations[i].name];
                                    if (animationName === 'idle') {
                                        const animationClip = newAnimations[i];
                                        newAction = newMixer.clipAction(animationClip);
                                        break;
                                    };
                                }
                                catch (error) {
                                    continue;
                                };
                            };   
                            newAction.setLoop(THREE.LoopOnce);
                            newAction.play();
                            p.action = newAction;
                            newMixer.addEventListener('finished', (e) => {
                                this.scene.remove(e.action.getRoot());
                            });
                        };
                        // check for damage (registers 1 tick after)
                        let damage = 0;
                        if (p.target.protectionPrayer !== p.damageType) {
                            damage = this.caller.minDamage + Math.floor(Math.random() * (this.caller.maxDamage - this.caller.minDamage + 1));
                        };
                        this.data.requests.queue.push({
                            'fun': () => {
                                p.target.takeDamage(damage);
                            },
                            'timer': 1
                        });
                        // update data 
                        p.clock = new THREE.Clock();
                        p.timer = 1; // keep updating position for 1 tick (stick to target)
                        p.state = 'impact';
                    }
                    else if (p.state === 'impact') {
                        // update data (mark for immediate removal from activeProjectiles)
                        p.clock = new THREE.Clock();
                        p.state = 'remove';
                    };
                }
            });
        };

        ///////////////////////////////////
        // continuous updates: update VFX
        ///////////////////////////////////

        // stop updating things that have expired
        this.activeProjectiles = this.activeProjectiles.filter(p => p.state !== 'remove');
        this.tempMixerActions = this.tempMixerActions.filter(ob => ob.a.enabled);

        // update active projectiles
        for (let projectile of this.activeProjectiles) {
            const delta = projectile.clock.getDelta();
            const elapsed = projectile.clock.getElapsedTime();
            let r;
            if (projectile.state === 'impact') {
                r = projectile.target.hull.position.clone();
                r.x += this._offsetTargetX;
                r.y += this._offsetTargetY;
                r.z += this._offsetTargetZ;
            } else {
                if (projectile.state === 'preProjectile') {
                    const r0 = projectile.r0.clone();
                    const deltaR = this._intermediatePosition.clone().sub(r0.clone());
                    const scaleFactor = Math.min(elapsed / (projectile.ticksPreProjectileTravel * this.gameProperties.tickLength), 1);
                    r = r0.clone().addScaledVector(deltaR, scaleFactor);
                }
                else if (projectile.state === 'projectile') {
                    const r0 = this._intermediatePosition.clone();
                    const rTarget = projectile.target.hull.position.clone();
                    rTarget.x += this._offsetTargetX;
                    rTarget.y += this._offsetTargetY;
                    rTarget.z += this._offsetTargetZ;
                    const deltaR = rTarget.clone().sub(r0.clone());
                    const scaleFactor = elapsed / (projectile.ticksProjectileTravel * this.gameProperties.tickLength);
                    r = r0.clone().addScaledVector(deltaR, scaleFactor);
                };
            };
            projectile.model.position.set( ...r );
            projectile.action.getMixer().update(delta);
        };

        // update transition effects
        this.tempMixerActions.forEach((ob) => {
            ob.a.getMixer().update(ob.clock.getDelta());
        });

    };

};



