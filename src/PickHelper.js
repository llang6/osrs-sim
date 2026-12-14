import * as THREE from 'three';


export class PickHelper {

    constructor() {

        this.raycaster = new THREE.Raycaster();

    };

    pick(normalizedPosition, scene, data, camera) {     

        // define defaults
        let clickedNPC = false;
        let clickedCoord = null;

        // clicked off canvas --> return defaults
        const { x, y } = normalizedPosition;
        if ((x <= -1) || (x >= 1) || (y <= -1) || (y >= 1)) {
            return {
                'clickedNPC': clickedNPC,
                'clickedCoord': clickedCoord
            };
        };

        // cast a ray through the camera
        this.raycaster.setFromCamera(normalizedPosition, camera);

        // check for intersected NPCs
        let intersections = [];
        data.npcs.forEach((npc) => {
            if (npc.state === 'active') { 
                const model = scene.getObjectByName(npc.model.name);
                const intersectModel = this.raycaster.intersectObject(model);
                const dModel = intersectModel.length ? intersectModel[0].distance : Number.MAX_SAFE_INTEGER;
                const hull = scene.getObjectByName(npc.hull.name);
                const intersectHull = this.raycaster.intersectObject(hull);
                const dHull = intersectHull.length ? intersectHull[0].distance : Number.MAX_SAFE_INTEGER;
                if ((intersectModel.length > 0) || (intersectHull.length > 0)) {
                    intersections.push({
                        'npc': npc,
                        'distance': Math.min(dModel, dHull)
                    });
                };
            };
        });

        if (intersections.length) {
            intersections.sort((a, b) => a.distance - b.distance);
            clickedNPC = intersections[0].npc;

            // temporary override to prioritize clicking void flares
            if (intersections.some(ob => ob.npc.name.slice(0, 9) === 'VoidFlare')) {
                clickedNPC = intersections.find(ob => ob.npc.name.slice(0, 9) === 'VoidFlare').npc;
            };
        };

        // check for intersected ground
        const intersectGround = this.raycaster.intersectObject(scene.getObjectByName('ground'));
        if (intersectGround.length) {
            clickedCoord = intersectGround[0].point;
        };

        return {
            'clickedNPC': clickedNPC,
            'clickedCoord': clickedCoord
        };

    };
    
};