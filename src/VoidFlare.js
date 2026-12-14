import * as THREE from 'three';
import * as helpers from './helpers.js';


export class VoidFlare {


    _offsetModelX = 0;
    _offsetModelY = 0;
    _offsetModelZ = 0;
    _offsetTile = 0.01;
    _scaleModel = 0.03;
    _h = 7.5; // hull height
    _overheadChargeOffsetY = 8;
    _overheadChargeWidth = 50;
    _overheadHPOffsetY = 10;
    _overheadHPWidth = 50;
    _hitsplatOffsetY = 0;


    constructor(id, scene, gameProperties, data, modelMap, modelName, modelKey, soundMap, 
        tile, stats) {
        
        this.id = id;
        this.name = `VoidFlare_${id}`;
        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.modelMap = modelMap;
        this.modelName = modelName;
        this.modelKey = modelKey;
        this.soundMap = soundMap;
        
        this.size = 2;
        this.tilePosition = tile;
        this.model = null;
        this.hull = null;
        this.mesh = null;

        this.stats = stats;
        this.health = stats.health;
        this.chargeTimer = stats.chargeTime;

        this.attackTarget = null;
        this.healTarget = null;

        this.overheadHPTimer = 0;
        this.overheadChargeTimer = 0;

        this.hitsplats = [];
        this.queuedActions = [];
        this.state = 'spawning';

        this.initModel();
        this.queuedActions.push({
            'fun': () => {
                this.makeAttackable();
            },
            'timer': 3
        });
    };


    initModel() {
        // --- tile
        const coords = helpers.tile2WorldCoord(this.tilePosition, this.gameProperties, this.size);
        const geo = new THREE.BoxGeometry(this.size * this.gameProperties.tileSize, this.size * this.gameProperties.tileSize, 0.001);
        const edges = new THREE.EdgesGeometry(geo);
        const lineMat = new THREE.LineBasicMaterial({color: 0xFF0000});
        this.mesh = new THREE.LineSegments(edges, lineMat);
        this.mesh.rotation.x = -0.5 * Math.PI;
        this.mesh.position.set(coords.x, coords.y + this._offsetTile, coords.z);
        this.mesh.visible = this.gameProperties.renderTiles;
        this.scene.add(this.mesh);
    
        // --- model and animations
        this.model = this.modelMap[this.modelName]['model'].clone();
        this.model.position.set(coords.x + this._offsetModelX, coords.y + this._offsetModelY, coords.z + this._offsetModelZ);
        this.model.scale.set(this._scaleModel, this._scaleModel, this._scaleModel);
        this.scene.add(this.model);
        this.animationHelper = this.modelMap[this.modelName]['animationHelper'];
        this.model.name = '';

        // --- clickbox / hull
        const r = this.gameProperties.tileSize / 2;
        const geometry = new THREE.CylinderGeometry(r, r, this._h, 32); 
        const material = new THREE.MeshBasicMaterial({color: 0xFF0000}); 
        this.hull = new THREE.Mesh(geometry, material); 
        this.hull.position.set(coords.x, coords.y + this._h / 2, coords.z);
        this.hull.visible = false;
        this.scene.add(this.hull);
        this.hull.name = '';
    };


    makeAttackable() {
        this.model.name = this.name;
        this.hull.name = `${this.name}Hull`;
        this.state = 'active';
        this.overheadHPTimer = Number.MAX_SAFE_INTEGER;
        this.overheadChargeTimer = Number.MAX_SAFE_INTEGER;
    };


    takeDamage(value, prayedAgainst=false, overhit=false) {
        if (this.state !== 'active') {return};

        const damageValue = overhit ? value : Math.min(value, this.health);
        this.health -= damageValue;

        // this.overheadHPTimer = 5;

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


    updateTick() {
        if (!this.data.game.tickChange) return;

        this.processQueuedActions();

        if (this.state !== 'active') return;

        if (this.chargeTimer === 0 && this.health > 0) {
            this.explode();
        };

        this.chargeTimer --;
    };


    explode() {
        this.queuedActions.push({
            'fun': () => {
                this.healTarget.takeDamage(-70);
            },
            'timer': 1
        });
        this.queuedActions.push({
            'fun': () => {
                this.attackTarget.takeDamage(35);
                this.soundMap['yama_void_flare_explode'].currentTime = 0;
                this.soundMap['yama_void_flare_explode'].volume = 0.02;
                this.soundMap['yama_void_flare_explode'].play();
            },
            'timer': 2
        });
        this.queuedActions.push({
            'fun': () => {
                this.die();
                this.clear();
            },
            'timer': 3
        });
    };


    setAttackTarget(target) {
        this.attackTarget = target;
    };


    setHealTarget(target) {
        this.healTarget = target;
    };


    die() {
        this.state = 'dying';
    };


    clear() {
        this.state = 'dead';
        this.scene.remove(this.mesh);
        this.scene.remove(this.hull);
        this.scene.remove(this.model);
        this.data.npcs = this.data.npcs.filter(npc => npc.name !== this.name);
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


};