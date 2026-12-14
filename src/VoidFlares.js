import { VoidFlare } from './VoidFlare.js';
import * as helpers from './helpers.js';


export class VoidFlares {


    _maxNum = 4;
    _possibleTiles = [[5, 7], [21, 7], [8, 15], [18, 15]];


    constructor(caller, scene, gameProperties, data, vfx) {
        this.caller = caller;
        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.modelMap = vfx.modelMap;
        this.modelName = vfx.modelName;
        this.modelKey = vfx.animationKey;
        this.soundMap = vfx.soundMap;

        this.activeFlares = [];
        this.count = 0;
    };


    _spawn(tile, stats) {
        const voidFlare = new VoidFlare(
            this.count,
            this.scene, this.gameProperties, this.data, 
            this.modelMap, this.modelName, this.modelKey, this.soundMap, 
            tile, stats
        );
        voidFlare.setHealTarget(this.caller);
        voidFlare.setAttackTarget(this.caller.attackTarget);
        this.activeFlares.push(voidFlare);
        this.data.npcs.push(voidFlare);
        this.count ++;
    };


    spawn(num) {
        const trueNum = Math.min(this._maxNum - this.activeFlares.length, num);
        if (trueNum === 0) return;
        this.soundMap['yama_void_flare_spawn'].currentTime = 0;
        this.soundMap['yama_void_flare_spawn'].volume = 0.02;
        this.soundMap['yama_void_flare_spawn'].play();
        const occupiedTiles = this.activeFlares.map((ob) => ob.tilePosition);
        const availableTiles = occupiedTiles.length ? helpers.tileSetDiff(this._possibleTiles, occupiedTiles) : this._possibleTiles;
        if (trueNum === 1) {
            this._spawn(availableTiles[0], {'lvlHitpoints': 142, 'health': 71, 'chargeTime': 14});
        }
        else {
            this._spawn(availableTiles[0], {'lvlHitpoints': 142, 'health': 71, 'chargeTime': 22});
            this._spawn(availableTiles[1], {'lvlHitpoints': 142, 'health': 71, 'chargeTime': 22});
        };
    };


    update() {
        this.activeFlares.forEach((ob) => {
            ob.updateTick();
            ob.animate();
        });
        this.activeFlares = this.activeFlares.filter(ob => ob.state !== 'dead');
    };


    clear() {
        this.activeFlares.forEach((ob) => {ob.clear()});
        this.data.npcs = this.data.npcs.filter(npc => npc.name.slice(0, 9) !== 'VoidFlare');
        this.activeFlares = [];
    };


};