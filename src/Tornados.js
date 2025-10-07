import * as THREE from '../node_modules/three/build/three.module.js';
import * as helpers from './helpers.js';


export class Tornados {

    _scale = 0.01;
    _offsetY = 0;
    _offsetX = 0;
    _offsetZ = 0;

    _minDamage = 14;
    _maxDamage = 25;

    constructor(scene, gameProperties, data, vfx, lifetimeTicks=20) {

        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.vfx = vfx;

        this.lifetimeTicks = lifetimeTicks;

        this.activeTornados = [];

    };

    clear() {

        this.activeTornados.forEach((ob) => {
            this.scene.remove(ob.model);
            this.scene.remove(ob.tileMesh);
        });

        this.activeTornados = [];

    };

    addNewTornado(tile, target) {

        // true tile
        const initCoords = helpers.tile2WorldCoord(tile, this.gameProperties);
        const tileGeometry = new THREE.BoxGeometry(this.gameProperties.tileSize, this.gameProperties.tileSize, 0.001);
        const tileEdges = new THREE.EdgesGeometry(tileGeometry);
        const tileLineMaterial = new THREE.LineBasicMaterial({color: 0xFF0000});
        const tileMesh = new THREE.LineSegments(tileEdges, tileLineMaterial);
        tileMesh.rotation.x = -0.5 * Math.PI;
        tileMesh.position.set(initCoords.x, initCoords.y + 0.1, initCoords.z);
        tileMesh.visible = this.gameProperties.renderTornadoTile;
        this.scene.add(tileMesh);

        // model
        const modelName = `vfxTornado`;
        const model = this.vfx.modelMap[modelName]['model'].clone();
        const initPosition = initCoords.clone();
        initPosition.y += this._offsetY;
        initPosition.x += this._offsetX;
        initPosition.z += this._offsetZ;
        model.position.set(initPosition.x, initPosition.y, initPosition.z);
        model.scale.set(this._scale, this._scale, this._scale);
        model.visible = this.gameProperties.renderTornadoModel;
        this.scene.add(model);

        // model animation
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
                        
        this.activeTornados.push({
            'currentTile': tile,
            'target': target,
            'nextTile': this.calculateNextTile(tile, target),
            'tileMesh': tileMesh,
            'model': model,
            'action': action,
            'clock': new THREE.Clock(),
            'lifeTimer': -1,
        });
                
    };

    calculateNextTile(tile, target) {
        // calculate next tile
        // tornados seem to path as an npc to player perimeter tiles, then move onto the player
        // if already in perimeter tiles or on player, next tile is the player's tile
        const playerTile = [ ...target.tilePosition ];
        if (helpers.getTileDistance(tile, [playerTile]) <= 1) {
            return playerTile;
        };
        // otherwise, path as an npc from tornado to player perimeter tiles
        let { perimeterTiles } = helpers.getAccessoryTiles(playerTile, 1, this.gameProperties);
        const { directions } = helpers.calculatePath(tile, perimeterTiles, this.gameProperties);        
        const nextTile = helpers.getTileRelative(tile, directions[directions.length - 1]);
        return nextTile;
    };

    update() {

        // check if tick changed
        if (this.data.game.tickChange) {
            
            // increment timer
            this.activeTornados.forEach((ob) => {
                ob.lifeTimer ++;
            });

            // move to next tile
            this.activeTornados.forEach((ob) => {
                if (ob.lifeTimer > 0) {
                    ob.clock = new THREE.Clock();
                    ob.currentTile = [ ...ob.nextTile ];
                    const pos = helpers.tile2WorldCoord(ob.currentTile, this.gameProperties);
                    ob.tileMesh.position.set(pos.x, pos.y + 0.1, pos.z);
                };
                // update new next tile
                ob.nextTile = this.calculateNextTile(ob.currentTile, ob.target);
            });
        
        };

        // update VFX and remove as necessary
        let newTornados = [];
        for (let tornado of this.activeTornados) {
            const delta = tornado.clock.getDelta();
            let newPosition = helpers.tile2WorldCoord(tornado.currentTile, this.gameProperties);
            newPosition.y += this._offsetY;
            newPosition.x += this._offsetX;
            newPosition.z += this._offsetZ;
            if (tornado.lifeTimer < this.lifetimeTicks) {
                const dr = newPosition.sub(tornado.model.position.clone());
                const scaleFactor = delta / Math.max(this.gameProperties.tickLength - tornado.clock.getElapsedTime(), delta);
                newPosition = tornado.model.position.clone().addScaledVector(dr, scaleFactor);
                tornado.model.position.set(newPosition.x, newPosition.y, newPosition.z);
                tornado.action.getMixer().update(delta);
                newTornados.push(tornado);
            }
            else {
                this.scene.remove(tornado.model);
                this.scene.remove(tornado.tileMesh);
            };
        };
        this.activeTornados = newTornados;

        // check for damage
        if (this.data.game.tickChange) {
            this.activeTornados.forEach((tor) => {
                const [xTor, yTor] = tor.currentTile;
                const [xPla, yPla] = tor.target.tilePosition;
                if (xTor === xPla && yTor === yPla) {
                    this.data.requests.queue.push({
                        'fun': () => {
                            const damage = this._minDamage + Math.floor((this._maxDamage - this._minDamage + 1) * Math.random());
                            tor.target.takeDamage(damage);
                        },
                        'timer': 1
                    });
                };
            });
        };

    };

};



