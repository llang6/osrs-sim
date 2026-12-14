import * as THREE from 'three';
import * as helpers from './helpers.js';


export class Warden {

    _offsetTile = [0, 0.1, 0];
    _offsetModel = [0.0, 0.15, 0.0];
    _scaleModel = 0.07;
    _h = 14.5; // hull height
    _r = 0.7; // hull diameter scale factor
    _overheadOffsetY = 10; // from half hull height to bottom of overhead
    _overheadHPOffsetY = 9;
    _overheadHPWidth = 100;
    _hitsplatOffsetY = 0;

    constructor(scene, gameProperties, data, chatHelper, modelMap, modelKey, soundMap, 
        initTile, initHeading, stats, options=null) {
        
        this.name = 'Warden';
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
        
        this.hitsplats = [];
        this.queuedActions = [];
        this.state = 'active';

        this.stats = stats;
        this.options = options;

        this.health = 0;
        this.phase = 4;

        this.attackStyle = null;
        this.attackTarget = null;
        this.protectionPrayer = null;

        this.attackTimer = 0;
        this.overheadHPTimer = 0;

        this.initModel(initTile, initHeading);

        this.takeDamage(-Math.floor(0.20 * this.stats.lvlHitpoints));
        this.soundMap['warden_charging'].currentTime = 0;
        this.soundMap['warden_charging'].volume = 0.02;
        this.soundMap['warden_charging'].play();

        this.queuedActions.push({
            'fun': () => {
                this.animationHelper.setAnimationLoop('attack');
            },
            'timer': 1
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
        this.model = this.modelMap['Warden']['model'];
        this.model.position.set(initCoords.x + this._offsetModel[0], initCoords.y + this._offsetModel[1], initCoords.z + this._offsetModel[2]);
        this.model.scale.set(this._scaleModel, this._scaleModel, this._scaleModel);
        this.model.rotation.set( ...helpers.deg2RotArray(helpers.headingDirection2Deg(initHeading)) );
        this.model.name = 'boss';
        this.model.visible = this.gameProperties.renderBoss;
        this.scene.add(this.model);
        this.animationHelper = this.modelMap['Warden']['animationHelper'];

        // --- clickbox / hull
        const r = this._r * this.size * this.gameProperties.tileSize / 2;
        const geometry = new THREE.CylinderGeometry(r, r, this._h, 32); 
        const material = new THREE.MeshBasicMaterial({color: 0xffff00}); 
        this.hull = new THREE.Mesh(geometry, material); 
        this.hull.position.set(initCoords.x, initCoords.y + this._h / 2, initCoords.z);
        this.hull.name = 'bossHull';
        this.hull.visible = false;
        this.scene.add(this.hull);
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
            this.soundMap['warden_take_damage'].currentTime = 0;
            this.soundMap['warden_take_damage'].volume = 0.02;
            this.soundMap['warden_take_damage'].play();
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

        // this.animationHelper.playAnimation('death');

        this.chatHelper.addMessage(`You win! You ate ${this.data.tracking.foodCount} food and drank ${this.data.tracking.drinkCount} potion doses.`);
        this.chatHelper.addMessage(`Press SHIFT + R to return to the menu.`);
    };

    clear() {
        this.protectionPrayer = null;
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

};