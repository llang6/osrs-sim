import * as THREE from 'three';
import * as helpers from './helpers.js';
import { ShadowCrash } from './DamageTiles.js';
import { Waves } from './DamageTiles.js';
import { VoidFlares } from './VoidFlares.js';


export class Yama {

    _offsetTile = [0, 0.1, 0];
    _offsetModel = [0.0, 0.15, 0.0];
    _scaleModel = 0.05;
    _h = 24.5; // hull height
    _r = 0.7; // hull diameter scale factor
    _overheadOffsetY = 10; // from half hull height to bottom of overhead
    _overheadHPOffsetY = 14;
    _overheadHPWidth = 100;
    _hitsplatOffsetY = 0;

    constructor(scene, gameProperties, data, chatHelper, modelMap, modelKey, soundMap, 
        initTile, initHeading, stats, options=null) {
        
        this.name = 'Yama';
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

        this.health = 800;
        this.phase = 3;

        this.attackStyle = ['Magic', 'Ranged'][Math.floor(2 * Math.random())];
        this.attackTarget = null;
        this.protectionPrayer = null;

        this.attackSeq1 = [
            'Shadow crash',
            'Auto',
            'Auto',
            'Shadow crash',
            'Auto',
            'Auto',
            'Auto',
            'Shadow crash'
        ];
        this.attackSeq2 = [
            'Auto',
            'Auto',
            'Shadow crash',
            'Auto',
            'Auto',
            'Auto + Shadow crash',
            'Auto',
            'Auto',
            'Auto',
            'Shadow crash'
        ];
        this.currentAttack = null;
        this.attackInd = 0;
        this.attackSeq = 1;

        this.attackCooldown = 7;
        this.attackTimer = 7;
        this.bindTimer = (options && options.pursuit) ? 4 : BigInt;
        this.voidFlareTimer = 63; // then goes to 70
        this.waveTimer = 32; // then goes to 56, then goes to 70
        this.waveCount = 0;
        this.overheadHPTimer = 0;

        this.voidFlares = new VoidFlares(this, this.scene, this.gameProperties, this.data, {
            'modelMap': this.modelMap,
            'modelName': 'VoidFlare',
            'animationKey': this.modelKey,
            'soundMap': this.soundMap
        });
        this.waves = new Waves(this, this.scene, this.gameProperties, this.data, {
            'modelMap': this.modelMap,
            'modelName': 'vfxShadowWall',
            'animationKey': this.modelKey,
            'soundMap': this.soundMap
        });
        this.shadowCrash = new ShadowCrash(this, this.scene, this.gameProperties, this.data, {
            'modelMap': this.modelMap,
            'modelName': 'vfxShadowCrash',
            'animationKey': this.modelKey,
            'soundMap': this.soundMap
        });

        this.initModel(initTile, initHeading);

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
        this.model = this.modelMap['Yami']['model'];
        this.model.position.set(initCoords.x + this._offsetModel[0], initCoords.y + this._offsetModel[1], initCoords.z + this._offsetModel[2]);
        this.model.scale.set(this._scaleModel, this._scaleModel, this._scaleModel);
        this.model.rotation.set( ...helpers.deg2RotArray(helpers.headingDirection2Deg(initHeading)) );
        this.model.name = this.name;
        this.model.visible = this.gameProperties.renderBoss;
        this.scene.add(this.model);
        this.animationHelper = this.modelMap['Yami']['animationHelper'];

        // --- clickbox / hull
        const r = this._r * this.size * this.gameProperties.tileSize / 2;
        const geometry = new THREE.CylinderGeometry(r, r, this._h, 32); 
        const material = new THREE.MeshBasicMaterial({color: 0xffff00}); 
        this.hull = new THREE.Mesh(geometry, material); 
        this.hull.position.set(initCoords.x, initCoords.y + this._h / 2, initCoords.z);
        this.hull.name = `${this.name}Hull`;
        this.hull.visible = false;
        this.scene.add(this.hull);
    };

    attack() {
        // handle standard attacks
        this.attackTimer --;
        if (this.attackTimer === 0) {
            this.getAttack();
            const { perimeterTiles } = helpers.getAccessoryTiles(this.tilePosition, this.size, this.gameProperties);
            if (helpers.contains(perimeterTiles, this.attackTarget.tilePosition)) {
                // melee attack
                this.attackMelee();
                this.voidFlares.spawn(1);
            }
            else {
                // parse attack from this.attack
                switch (this.currentAttack) {
                    case 'Auto':
                        this.attackAuto();
                        break;
                    case 'Shadow crash':
                        this.attackShadowCrash();
                        break;
                    case 'Auto + Shadow crash':
                        this.attackAutoPlusShadowCrash();
                        break; 
                };
            }
            this.attackTimer = this.attackCooldown;
        };

        // handle void flares
        this.voidFlareTimer --;
        if (this.voidFlareTimer === 0) {
            this.voidFlares.spawn(2);
            this.voidFlareTimer = 70;
        };

        // handle shadow waves
        this.waveTimer --;
        if (this.waveTimer === 0) {
            if (this.waveCount === 0) {
                this.waves.spawn();
                this.waveTimer = 56;
            }
            else {
                this.waves.spawn();
                this.queuedActions.push({
                    'fun': () => {
                        this.waves.spawn();
                    },
                    'timer': 14
                });
                this.queuedActions.push({
                    'fun': () => {
                        this.waves.spawn();
                    },
                    'timer': 21
                });
                this.waveTimer = 70;
            };
            this.waveCount ++;
        };
    };

    attackMelee() {
        // animation
        this.animationHelper.playAnimation('attackMelee');
        this.soundMap['yama_melee'].currentTime = 0;
        this.soundMap['yama_melee'].volume = 0.02;
        this.soundMap['yama_melee'].play();
        // check for damage immediately, render after 1 tick delay
        const prayer = this.attackTarget.protectionPrayer;
        this.queuedActions.push({
            'fun': (prayer) => {
                if (prayer === 'Melee') {
                    const damage = Math.floor(23 * Math.random());
                    this.attackTarget.takeDamage(damage, true);
                    console.log('You prayed correctly.');
                }
                else {
                    const damage = Math.floor(47 * Math.random());
                    this.attackTarget.takeDamage(damage, false);
                    console.log('You prayed incorrectly.');
                };
            },
            'timer': 1
        });
    };

    attackAuto() {
        // animate warning on player
        this.warnPlayer(this.attackStyle);
        this.soundMap[`yama_${this.attackStyle.toLowerCase()}_auto_warning`].currentTime = 0; 
        this.soundMap[`yama_${this.attackStyle.toLowerCase()}_auto_warning`].volume = 0.02;
        this.soundMap[`yama_${this.attackStyle.toLowerCase()}_auto_warning`].play();
        
        // snap animation after 1 tick delay
        this.queuedActions.push({
            'fun': () => {
                this.animationHelper.playAnimation('attackSnap');
            },
            'timer': 1
        });
        this.queuedActions.push({
            'fun': () => {
                this.soundMap['yama_snap'].currentTime = 0; 
                this.soundMap['yama_snap'].volume = 0.02;
                this.soundMap['yama_snap'].play();
            },
            'timer': 3
        });

        // check for damage after 3 tick delay
        const correctPrayer = this.attackStyle;
        this.queuedActions.push({
            'fun': () => {
                if (this.attackTarget.protectionPrayer === correctPrayer) {
                    const damage = Math.floor(4 * Math.random());
                    this.attackTarget.takeDamage(damage, true);
                    console.log('You prayed correctly.');
                }
                else {
                    const damage = Math.floor(47 * Math.random());
                    this.attackTarget.takeDamage(damage, false);
                    console.log('You prayed incorrectly.');
                };
                this.soundMap[`yama_${correctPrayer.toLowerCase()}_auto_hit`].currentTime = 0; 
                this.soundMap[`yama_${correctPrayer.toLowerCase()}_auto_hit`].volume = 0.02;
                this.soundMap[`yama_${correctPrayer.toLowerCase()}_auto_hit`].play();
            },
            'timer': 3
        });

        // alternate styles
        this.attackStyle = (this.attackStyle === 'Ranged') ? 'Magic' : 'Ranged';
    };

    warnPlayer(magicOrRanged) {       
        const name = `vfxYama${magicOrRanged}Warning`;
        const model = this.modelMap[name]['model'].clone();
        const coords = this.attackTarget.model.position.clone();
        model.position.set(
            coords.x + 0, 
            coords.y + 0, 
            coords.z + 0
        );
        model.scale.set(0.03, 0.03, 0.03);
        const mixer = new THREE.AnimationMixer(model);
        const animations = this.modelMap[name]['animations'];
        const nameMapping = this.modelKey[name];
        let action;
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
        this.scene.add(model);
        action.setLoop(THREE.LoopOnce);
        action.play();
        this.warning = {
            'a': action,
            'm': model,
            'clock': new THREE.Clock(),
        };
        mixer.addEventListener('finished', (e) => {
            this.scene.remove(e.action.getRoot());
            this.warning = null;
        });
    };

    attackShadowCrash(animation=true) {
        if (animation) {
            this.animationHelper.playAnimation('attackSnap');
            this.queuedActions.push({
                'fun': () => {
                    this.soundMap['yama_snap'].currentTime = 0; 
                    this.soundMap['yama_snap'].volume = 0.02;
                    this.soundMap['yama_snap'].play();
                },
                'timer': 2
            });
        };
        this.queuedActions.push({
            'fun': () => {
                this.soundMap['yama_shadow_crash_explode'].currentTime = 0; 
                this.soundMap['yama_shadow_crash_explode'].volume = 0.02;
                this.soundMap['yama_shadow_crash_explode'].play();
            },
            'timer': 5
        });
        this.queuedActions.push({
            'fun': () => {
                this.soundMap['yama_shadow_crash_explode'].currentTime = 0; 
                this.soundMap['yama_shadow_crash_explode'].volume = 0.02;
                this.soundMap['yama_shadow_crash_explode'].play();
            },
            'timer': 8
        });
        this.queuedActions.push({
            'fun': () => {
                this.soundMap['yama_shadow_crash_explode'].currentTime = 0; 
                this.soundMap['yama_shadow_crash_explode'].volume = 0.02;
                this.soundMap['yama_shadow_crash_explode'].play();
            },
            'timer': 11
        });
        if (Math.random() < 0.5) {
            this.queuedActions.push({
                'fun': () => {
                    const tile = this.attackTarget.tilePosition;
                    this.shadowCrash.spawn(tile, 'Vertical');
                },
                'timer': 2
            });
            this.queuedActions.push({
                'fun': () => {
                    const tile = this.attackTarget.tilePosition;
                    this.shadowCrash.spawn(tile, 'Diagonal');
                },
                'timer': 5
            });
            this.queuedActions.push({
                'fun': () => {
                    const tile = this.attackTarget.tilePosition;
                    this.shadowCrash.spawn(tile, 'Horizontal');
                },
                'timer': 8
            });
        }
        else {
            this.queuedActions.push({
                'fun': () => {
                    const tile = this.attackTarget.tilePosition;
                    this.shadowCrash.spawn(tile, 'Horizontal');
                },
                'timer': 2
            });
            this.queuedActions.push({
                'fun': () => {
                    const tile = this.attackTarget.tilePosition;
                    this.shadowCrash.spawn(tile, 'Diagonal');
                },
                'timer': 5
            });
            this.queuedActions.push({
                'fun': () => {
                    const tile = this.attackTarget.tilePosition;
                    this.shadowCrash.spawn(tile, 'Vertical');
                },
                'timer': 8
            });
        };
    };

    attackAutoPlusShadowCrash() {
        this.attackShadowCrash(false);
        this.attackAuto();
    };

    getAttack() {
        if (this.attackSeq === 1) {
            this.currentAttack = this.attackSeq1[this.attackInd];
            this.attackInd ++;
            if (this.attackInd === this.attackSeq1.length) {
                this.attackSeq = 2;
                this.attackInd = 0;
            };
        }
        else {
            this.currentAttack = this.attackSeq2[this.attackInd];
            this.attackInd ++;
            if (this.attackInd === this.attackSeq2.length) {
                this.attackInd = 0;
            };
        };
    };

    takeDamage(value, prayedAgainst=false) {
        if (this.state !== 'active') {return};

        this.health = Math.min(Math.max(this.health - value, 0), this.stats.lvlHitpoints);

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

        this.soundMap['enemyDamage'].currentTime = 0;
        this.soundMap['enemyDamage'].volume = 0.10;
        this.soundMap['enemyDamage'].play();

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
        if (this.warning) {
            const coords = this.attackTarget.model.position.clone();
            this.warning.m.position.set(
                coords.x + 0, 
                coords.y + 0, 
                coords.z + 0
            );
            this.warning.a.getMixer().update(this.warning.clock.getDelta());
        };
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