import * as THREE from '../node_modules/three/build/three.module.js';
import * as helpers from './helpers.js';


export class GauntletTiles {

    offset = 0.1;
    minDamage = 10;
    maxDamage = 20;

    constructor(scene, gameProperties, data) {

        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;

        this.timer = 7;
        this.warningDurations = {
            1: 7,
            2: 5,
            3: 3
        };
        this.damageDurations = {
            1: 14,
            2: 10,
            3: 6
        };
        this.state = 'warmup';
        this.phase = 1;
        this.tileOptions1 = [
            [
                ...this.tileRange([0, 0], [2, 11]), 
                ...this.tileRange([9, 0], [11, 11])
            ],
            [
                ...this.tileRange([0, 0], [11, 2]), 
                ...this.tileRange([0, 9], [11, 11])
            ],
            [
                ...this.tileRange([0, 0], [3, 11])
            ],
            [
                ...this.tileRange([0, 0], [11, 3])
            ],
            [
                ...this.tileRange([8, 0], [11, 11])
            ],
            [
                ...this.tileRange([0, 8], [11, 11])
            ],
            [
                ...this.tileRange([4, 4], [9, 9])
            ],
            [
                ...this.tileRange([4, 2], [9, 7])
            ],
            [
                ...this.tileRange([2, 2], [7, 7])
            ],
            [
                ...this.tileRange([2, 4], [7, 9])
            ],
            [
                ...this.tileRange([0, 0], [5, 5])
            ],
            [
                ...this.tileRange([6, 0], [11, 5])
            ],
            [
                ...this.tileRange([6, 6], [11, 11])
            ],
            [
                ...this.tileRange([0, 6], [5, 11])
            ],
        ];
        this.tileOptions2 = [
            [
                ...this.tileRange([0, 0], [11, 1]),
                ...this.tileRange([0, 2], [1, 9]),
                ...this.tileRange([10, 2], [11, 9]),
                ...this.tileRange([0, 10], [11, 11]),
            ],
            [
                ...this.tileRange([0, 0], [3, 3]),
                ...this.tileRange([8, 0], [11, 3]),
                ...this.tileRange([0, 8], [3, 11]),
                ...this.tileRange([8, 8], [11, 11])
            ],
            [
                ...this.tileRange([1, 1], [4, 4]),
                ...this.tileRange([7, 1], [10, 4]),
                ...this.tileRange([1, 7], [4, 10]),
                ...this.tileRange([7, 7], [10, 10])
            ],
            [
                ...this.tileRange([0, 0], [2, 2]),
                ...this.tileRange([9, 0], [11, 2]),
                ...this.tileRange([0, 9], [2, 11]),
                ...this.tileRange([9, 9], [11, 11]),
                ...this.tileRange([4, 4], [7, 7])
            ],
            [
                ...this.tileRange([0, 6], [5, 11])
            ]
        ];

        this.activeTiles = [];
        this.activeTileObjects = [];

    };

    tileRange(tile0, tile1) {
        const array = [];
        const [x0, y0] = tile0;
        const [x1, y1] = tile1;
        for (let x = x0; x <= x1; x++) {
            for (let y = y0; y <= y1; y++) {
                array.push([x, y]);
            };
        };
        return array;
    };

    newWarningTiles() {

        // clear existing tiles
        this.activeTiles = [];
        this.activeTileObjects.forEach(tile => this.scene.remove(tile));
        this.activeTileObjects = [];

        // select new ones
        if (this.phase === 3) {
            const randInd = Math.floor(Math.random() * this.tileOptions2.length);
            this.activeTiles = this.tileOptions2[randInd];
        }
        else {
            const randInd = Math.floor(Math.random() * this.tileOptions1.length);
            this.activeTiles = this.tileOptions1[randInd];
        };

        // add them to the scene
        for (let tile of this.activeTiles) {
            const coords = helpers.tile2WorldCoord(tile, this.gameProperties);                  
            const tileGeometry = new THREE.PlaneGeometry(
                0.98 * this.gameProperties.tileSize, 0.98 * this.gameProperties.tileSize
            );
            const tileMaterial = new THREE.MeshPhongMaterial({color: '#FF0000'});
            tileMaterial.transparent = true;
            tileMaterial.opacity = 0.5;
            const tileMesh = new THREE.Mesh(tileGeometry, tileMaterial);
            tileMesh.position.set(coords.x, coords.y + this.offset, coords.z);
            tileMesh.rotation.x = -0.5 * Math.PI;
            this.scene.add(tileMesh);
            this.activeTileObjects.push(tileMesh);
        };

        // set timer and state
        this.timer = this.warningDurations[this.phase];
        this.state = 'warning';

    };

    warningToDamageTiles() {

        // change the color of existing tiles
        const newActiveTileObjects = [];
        for (let tile of this.activeTileObjects) {
            const pos = tile.position.clone();
            const tileGeometry = new THREE.PlaneGeometry(
                0.98 * this.gameProperties.tileSize, 0.98 * this.gameProperties.tileSize
            );
            const tileMaterial = new THREE.MeshPhongMaterial({color: '#FFA500'});
            tileMaterial.transparent = true;
            tileMaterial.opacity = 0.5;
            const tileMesh = new THREE.Mesh(tileGeometry, tileMaterial);
            tileMesh.position.set(pos.x, pos.y, pos.z);
            tileMesh.rotation.x = -0.5 * Math.PI;
            this.scene.remove(tile);
            this.scene.add(tileMesh);
            newActiveTileObjects.push(tileMesh);
        };
        this.activeTileObjects = newActiveTileObjects;

        // set timer and state
        this.timer = this.damageDurations[this.phase];
        this.state = 'damage';

    };

    update() {

        // check if tick changed
        if (this.data.game.tickChange) {
            
            // decrement cooldown
            this.timer --;

            // check for forced change in state due to boss phasing
            if (this.phase !== this.data.boss.phase) {
                this.phase = this.data.boss.phase;
                this.newWarningTiles();
            };

            // check for natural change in state
            if (this.timer === 0) {
                if (this.state === 'warmup' || this.state === 'damage') {
                    this.newWarningTiles();
                }
                else {
                    this.warningToDamageTiles();
                };
            };

            // check for damage (update *after* player moves)
            if (this.state === 'damage' && this.data.boss.state === 'active') {
                if (helpers.contains(this.activeTiles, this.data.player.tilePosition)) {
                    const damage = this.minDamage + Math.floor(Math.random() * (this.maxDamage - this.minDamage + 1));
                    this.data.requests.queue.push({
                        'fun': () => {
                            this.data.player.takeDamage(damage);
                        },
                        'timer': 1
                    });
                };
            };

        };

    };

};
