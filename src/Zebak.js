import * as THREE from 'three';
import * as helpers from './helpers.js';
import { ZebakProjectiles } from './Projectiles.js';


export class Zebak {

    _offsetTile = [0, 0.1, 0];
    _offsetModel = [0.8, 0.15, 0.1];
    _scaleModel = 0.02;
    _h = 10; // hull height
    _r = 0.8 // hull diameter factor
    _overheadOffsetY = 9; // from half hull height to bottom of overhead
    _overheadHPOffsetY = 8;
    _hitsplatOffsetY = 0;

    minDamage = 20;
    maxDamage = 40;

    constructor(scene, gameProperties, data, chatHelper, modelMap, modelKey, soundMap, 
        initTile, initHeading, stats, options=null) {
        
        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.chatHelper = chatHelper;
        this.modelMap = modelMap;
        this.modelKey = modelKey;
        this.soundMap = soundMap;
        
        this.size = 5;
        this.tilePosition = initTile;
        this.model = null;
        this.rotation = helpers.headingDirection2Deg(initHeading);
        this.canRotate = false;
        this.canMove = false;
        this.path = [];
        this.queuedAnimations = [];
        
        this.hitsplats = [];
        this.queuedActions = [];
        this.state = 'active';

        this.stats = stats;
        this.options = options;

        this.health = null;
        this.phase = null;

        this.attackStyle = null;
        this.attackTarget = null;
        this.protectionPrayer = null;

        this.attackTimer = 0;
        this.attackCooldown = 4;
        this.overheadHPTimer = 0;

        this.initModel(initTile, initHeading);

        this.projectiles = new ZebakProjectiles(this, scene, gameProperties, data, {
            'modelMap': modelMap,
            'animationKey': modelKey,
            'soundMap': soundMap
        });

    };

    initModel(initTile, initHeading) {
        // --- tile
        const initCoords = helpers.tile2WorldCoord(initTile, this.gameProperties, this.size);
        const tileGeometry = new THREE.BoxGeometry(this.gameProperties.tileSize * this.size, this.gameProperties.tileSize * this.size, 0.001);
        const tileEdges = new THREE.EdgesGeometry(tileGeometry);
        const tileLineMaterial = new THREE.LineBasicMaterial({color: 0xFF0000});
        this.tile = new THREE.LineSegments(tileEdges, tileLineMaterial);
        this.tile.rotation.x = -0.5 * Math.PI;
        this.tile.position.set(initCoords.x, initCoords.y + this._offsetTile[1], initCoords.z);
        this.tile.visible = this.gameProperties.renderTiles;
        this.scene.add(this.tile);
    
        // --- model and animations
        this.model = this.modelMap['Zebak']['model'];
        this.model.position.set(initCoords.x + this._offsetModel[0], initCoords.y + this._offsetModel[1], initCoords.z + this._offsetModel[2]);
        this.model.scale.set(this._scaleModel, this._scaleModel, this._scaleModel);
        this.model.rotation.set( ...helpers.deg2RotArray(helpers.headingDirection2Deg(initHeading)) );
        this.model.name = 'Zebak';
        this.model.visible = this.gameProperties.renderBoss;
        this.scene.add(this.model);
        this.animationHelper = this.modelMap['Zebak']['animationHelper'];

        // --- clickbox / hull
        const r = this._r * this.size * this.gameProperties.tileSize / 2;
        const geometry = new THREE.CylinderGeometry(r, r, this._h, 32); 
        const material = new THREE.MeshBasicMaterial({color: 0xffff00}); 
        this.hull = new THREE.Mesh(geometry, material); 
        this.hull.position.set(initCoords.x, initCoords.y + this._h / 2, initCoords.z);
        this.hull.name = 'ZebakHull';
        this.hull.visible = false;
        this.scene.add(this.hull);
    };

    setProtectionPrayer(prayer) {
        this.protectionPrayer = prayer;
    };

    setPath(path) {
        this.path = path;
    };

    setAttackTarget(target) {
        this.attackTarget = target;
        let { meleeTiles } = helpers.getAccessoryTiles(this.tilePosition, this.size, this.gameProperties);
        const { directions } = helpers.calculatePath(target.tilePosition, meleeTiles, this.gameProperties);
        const path = [this.tilePosition];
        for (let i = directions.length - 1; i >= 0; i--) {
            helpers.getTileRelative(path[path.length - 1], helpers.getOppositeDirection(directions[i]));
        };
        path.shift();
        this.setPath(path);
    };

    takeDamage(value, prayedAgainst=false) {
        if (this.state !== 'active') {return};
        this.health = Math.max(this.health - value, 0);

        this.overheadHPTimer = 5;

        if (this.health === 0) {
            this.queuedActions.push({
                'fun': () => {
                    this.die();
                },
                'timer': 1
            });
            this.queuedActions.push({
                'fun': () => {
                    this.clear();
                },
                'timer': 4
            });
        };

        if (value > 0) {
            this.soundMap['enemyDamage'].currentTime = 0;
            this.soundMap['enemyDamage'].volume = 0.2;
            this.soundMap['enemyDamage'].play();
        };

        let indexPosition = 0;
        if (this.hitsplats.length) {
            indexPosition = (this.hitsplats[this.hitsplats.length - 1].indexPosition + 1) % 4;
        };
        this.hitsplats.push({
            'value': value,
            'prayedAgainst': prayedAgainst,
            'indexPosition': indexPosition,
            'timer': new THREE.Clock(),
            'duration': 1
        });
    };

    die() {
        this.state = 'inactive';
        this.animationHelper.playAnimation('death');
    };

    clear() {
        this.protectionPrayer = null;
        this.projectiles.clear();
        this.scene.remove(this.tile);
        this.scene.remove(this.hull);
        this.scene.remove(this.model);
    };

    onAttackedImmediate(style) {
        // pass
    };

    animate() {
        this.animationHelper.update();
    };

    processQueuedActions() {
        const newQueuedActions = [];
        this.queuedActions.forEach(act => {
            act.timer --;
            if (act.timer === 0) {
                act.fun();
            }
            else {
                newQueuedActions.push(act);
            };
        });
        this.queuedActions = newQueuedActions;
    };

    updateProjectiles() {
        // check for active state
        if (this.state !== 'active') {return};
        // tick change updates
        if (this.data.game.tickChange) {
        // decrement cooldown
            this.attackTimer = Math.max(this.attackTimer - 1, 0);
            // check for attack being off cooldown
            if (this.attackTimer === 0) {
                // launch a random projectile
                this.animationHelper.playAnimation('attack');
                const style = (Math.random() < 0.5) ? 'Magic' : 'Ranged';
                this.data.requests.queue.push({
                    'fun': () => {
                        this.projectiles.addNewProjectile(style);
                    },
                    'timer': 1
                });
                this.attackTimer = this.attackCooldown;
            };
        };
        // continuous updates
        this.projectiles.update();
    };

};