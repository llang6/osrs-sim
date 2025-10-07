import * as THREE from '../node_modules/three/build/three.module.js';


export class PickHelper {

    constructor() {

        this.raycaster = new THREE.Raycaster();

    };

    pick(normalizedPosition, scene, camera) {     

        // define defaults
        let clickedBoss = false;
        let clickedCoord = null;

        // clicked off canvas --> return defaults
        const { x, y } = normalizedPosition;
        if ((x <= -1) || (x >= 1) || (y <= -1) || (y >= 1)) {
            return {
                'clickedBoss': clickedBoss,
                'clickedCoord': clickedCoord
            };
        };

        // cast a ray through the camera
        this.raycaster.setFromCamera(normalizedPosition, camera);

        // check for intersected objects
        let intersectBoss = false;
        if (scene.getObjectByName('boss')) {
            intersectBoss = this.raycaster.intersectObject(scene.getObjectByName('boss'));
        };
        let intersectBossHull = false;
        if (scene.getObjectByName('bossHull')) {
            intersectBossHull = this.raycaster.intersectObject(scene.getObjectByName('bossHull'));
        };
        if (intersectBoss.length || intersectBossHull.length) {
            clickedBoss = true;
        };
        const intersectGround = this.raycaster.intersectObject(scene.getObjectByName('ground'));
        if (intersectGround.length) {
            clickedCoord = intersectGround[0].point;
        };

        return {
            'clickedBoss': clickedBoss,
            'clickedCoord': clickedCoord
        };

    };
    
};