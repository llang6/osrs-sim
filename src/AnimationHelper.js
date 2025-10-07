import * as THREE from '../node_modules/three/build/three.module.js';


export class AnimationHelper {
    
    fadeDuration = 0.2;

    constructor(model, mixer, animationsMap, currentAction) {
        this.model = model;
        this.mixer = mixer;
        this.mixerClock = new THREE.Clock();
        this.animationsMap = animationsMap;
        this.currentAction = null;

        const action = this.animationsMap.get(currentAction);
        if (action) {
            action.play();
            this.currentAction = currentAction;
        }
        else {
            console.log(`Warning: initial animation '${currentAction}' not found`);
        };
    };

    playAnimation(play) {
        const action = this.animationsMap.get(play);
        if (action) {
            action.reset();
            action.setLoop(THREE.LoopOnce);
            action.play();
        }
        else {
            console.log(`Warning: animation '${play}' not found`);
        };
    };

    setAnimationLoop(play) {
        if (this.currentAction !== play) {
            const toPlay = this.animationsMap.get(play);
            if (toPlay) {
                if (this.currentAction) {
                    const current = this.animationsMap.get(this.currentAction);
                    current.fadeOut(this.fadeDuration);
                };

                toPlay.reset().fadeIn(this.fadeDuration).play();

                this.currentAction = play;
            }
            else {
                console.log(`Warning: animation '${play}' not found`);
            };
        };
    };

    update() {
        const delta = this.mixerClock.getDelta();
        this.mixer.update(delta);
    };
    
};