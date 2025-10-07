import * as THREE from '../node_modules/three/build/three.module.js';


export class HunllefProjectiles {

    constructor(scene, gameProperties, data, vfx) {

        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.vfx = vfx;

        this._scale = 0.02;
        this._offsetSourceY = 6;
        this._offsetSourceX = -1;
        this._offsetSourceZ = -3;
        this._offsetTargetY = 5;
        this._offsetTargetX = 0;
        this._offsetTargetZ = 0;

        this.activeProjectiles = [];

    };

    clear() {

        this.activeProjectiles.forEach((p) => {
            this.scene.remove(p.model);
        });

        this.activeProjectiles = [];

    };

    addNewProjectile(source, target, damageType, travelTimeTicks=2) {

        const modelName = `vfxHunllef${damageType}Travel`;
        const model = this.vfx.modelMap[modelName]['model'].clone();
        const initPosition = source.position.clone();
        initPosition.y += this._offsetSourceY;
        initPosition.x += this._offsetSourceX;
        initPosition.z += this._offsetSourceZ;
        model.position.set(initPosition.x, initPosition.y, initPosition.z);
        model.scale.set(this._scale, this._scale, this._scale);
        this.scene.add(model);
        
        this.vfx.soundMap[`hunllef${damageType}`].currentTime = 0; // to do: change sound
        this.vfx.soundMap[`hunllef${damageType}`].volume = 0.2;
        this.vfx.soundMap[`hunllef${damageType}`].play();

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
            'target': target,
            'travelTimeTicks': travelTimeTicks,
            'damageTimer': travelTimeTicks + 1,
            'damageType': damageType
        });
                
    };

    update() {

        // check if tick changed
        if (this.data.game.tickChange) {
            
            // decrement timer
            this.activeProjectiles.forEach((p) => {
                p.damageTimer --;
            });

            // check for impact
            this.activeProjectiles.forEach((p) => {
                if (p.damageTimer === 0) {
                    // convert model and animation from warning to impact
                    if (this.vfx.modelMap[`vfxHunllef${p.damageType}Impact`]) {
                        const model = this.vfx.modelMap[`vfxHunllef${p.damageType}Impact`]['model'].clone();
                        model.position.set(p.model.position.x, p.model.position.y, p.model.position.z);
                        model.scale.set(this._scale, this._scale, this._scale);
                        this.scene.remove(p.model);
                        this.scene.add(model);
                        p.model = model;
                        // setup the impact animation
                        const mixer = new THREE.AnimationMixer(model);
                        let action;
                        const animations = this.vfx.modelMap[`vfxHunllef${p.damageType}Impact`]['animations'];
                        const nameMapping = this.vfx.animationKey[`vfxHunllef${p.damageType}Impact`];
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
                    }
                    else {
                        p.damageTimer = -1; // mark for immediate deletion
                    };
                };
            });
        
        };

        // update VFX and remove as necessary
        let newActiveProjectiles = [];
        for (let projectile of this.activeProjectiles) {
            const delta = projectile.clock.getDelta();
            let newPosition = projectile.target.position.clone();
            newPosition.y += this._offsetTargetY;
            newPosition.x += this._offsetTargetX;
            newPosition.z += this._offsetTargetZ;
            if (projectile.damageTimer !== 0) {
                const dr = newPosition.sub(projectile.model.position.clone());
                const scaleFactor = delta / Math.max(this.gameProperties.tickLength * projectile.travelTimeTicks - projectile.clock.getElapsedTime(), delta);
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

    };

};


export class PlayerProjectiles {

    constructor(scene, gameProperties, data, vfx) {

        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.vfx = vfx;

        this._scale = 0.02;
        this._offsetSourceY = 1;
        this._offsetSourceX = 0;
        this._offsetSourceZ = 0;
        this._offsetTargetY = 4;
        this._offsetTargetX = 0;
        this._offsetTargetZ = 0;

        this.activeProjectiles = [];

    };

    clear() {

        this.activeProjectiles.forEach((p) => {
            this.scene.remove(p.model);
        });

        this.activeProjectiles = [];

    };

    addNewProjectile(source, target, damageType, travelTimeTicks=2) {

        let modelName;
        if (damageType === 'Ranged') {
            modelName = 'vfxArrowTravel';
        }
        else if (damageType === 'Magic') {
            modelName = 'vfxFirewaveTravel';
        };
        const model = this.vfx.modelMap[modelName]['model'].clone();
        const initPosition = source.position.clone();
        initPosition.y += this._offsetSourceY;
        initPosition.x += this._offsetSourceX;
        initPosition.z += this._offsetSourceZ;
        model.position.set(initPosition.x, initPosition.y, initPosition.z);
        model.scale.set(this._scale, this._scale, this._scale);
        const targetPosition = target.position.clone();
        targetPosition.y += this._offsetTargetY;
        targetPosition.x += this._offsetTargetX;
        targetPosition.z += this._offsetTargetZ;
        model.lookAt(targetPosition);
        this.scene.add(model);
        
        this.vfx.soundMap['playerShoot'].currentTime = 0; // to do: change sound
        this.vfx.soundMap['playerShoot'].volume = 0.2;
        this.vfx.soundMap['playerShoot'].play();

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
            'target': target,
            'action': action,
            'clock': new THREE.Clock(),
            'travelTimeTicks': travelTimeTicks,
            'timer': travelTimeTicks + 1,
            'damageType': damageType
        });
                
    };

    update() {

        // check if tick changed
        if (this.data.game.tickChange) {
            
            // decrement timer
            this.activeProjectiles.forEach((p) => {
                p.timer --;
            });

            // check for impact
            this.activeProjectiles.forEach((p) => {
                if (p.timer === 0) {
                    // convert model and animation from warning to impact
                    if (p.damageType === 'Magic') {
                        const model = this.vfx.modelMap['vfxFirewaveImpact']['model'].clone();
                        model.position.set(p.model.position.x, p.model.position.y, p.model.position.z);
                        model.scale.set(this._scale, this._scale, this._scale);
                        this.scene.remove(p.model);
                        this.scene.add(model);
                        p.model = model;
                        // setup the impact animation
                        const mixer = new THREE.AnimationMixer(model);
                        let action;
                        const animations = this.vfx.modelMap['vfxFirewaveImpact']['animations'];
                        const nameMapping = this.vfx.animationKey['vfxFirewaveImpact'];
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
                    }
                    else {
                        p.timer = -1; // mark for immediate deletion
                    };
                };
            });
        
        };

        // update VFX and remove as necessary
        let newActiveProjectiles = [];
        for (let projectile of this.activeProjectiles) {
            const delta = projectile.clock.getDelta();
            let target = projectile.target.position.clone();
            target.x += this._offsetTargetX;
            target.y += this._offsetTargetY;
            target.z += this._offsetTargetZ;
            let newPosition = target.clone();
            if (projectile.timer !== 0) {
                const dr = target.sub(projectile.model.position.clone());
                const scaleFactor = delta / Math.max(this.gameProperties.tickLength * projectile.travelTimeTicks - projectile.clock.getElapsedTime(), delta);
                newPosition = projectile.model.position.clone().addScaledVector(dr, scaleFactor);  
            };
            projectile.model.position.set(newPosition.x, newPosition.y, newPosition.z);
            projectile.action.getMixer().update(delta);
            if (projectile.timer === -1) {
                this.scene.remove(projectile.model);
            } else {
                newActiveProjectiles.push(projectile);
            };
        };
        this.activeProjectiles = newActiveProjectiles;

    };

};





