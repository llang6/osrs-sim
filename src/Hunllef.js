import * as THREE from 'three';
import * as helpers from './helpers.js';
import { HunllefProjectiles } from './BasicProjectiles.js';
import { Tornados } from './Tornados.js';


export class Hunllef {

    _offsetTile = [0, 0.1, 0];
    _offsetModel = [0.8, 0.15, 0.1];
    _scaleModel = 0.04;
    _h = 10; // hull height
    _overheadOffsetY = 9; // from half hull height to bottom of overhead
    _overheadHPOffsetY = 8;
    _overheadHPWidth = 100;
    _hitsplatOffsetY = 0;

    _projectileMaxHit = 68;
    _projectileMaxHitReduced = 13;
    _stompMaxHit = 68;

    constructor(scene, gameProperties, data, chatHelper, modelMap, modelKey, soundMap, 
        initTile, initHeading, stats, options=null) {
        
        this.name = 'Hunllef';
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
        this.path = [];
        this.queuedAnimations = [];
        
        this.hitsplats = [];
        this.queuedActions = [];
        this.state = 'active';

        this.stats = stats;
        this.options = options;

        this.health = this.stats.lvlHitpoints;
        if (this.options && this.options.fight === 'skipToPhase3') {
            this.health = 332;
        };
        this.phase = 1;
        if (this.options && this.options.fight !== 'fullFight') {
            this.phase = 3;
        };

        this.attackStyle = 'Ranged';
        this.attackTarget = null;
        this.protectionPrayer = null;

        this.attackCount = 0;
        this.defenceCount = 0;
        this.attackTimer = 0;
        this.tornadoTimer = 5 + Math.floor(Math.random() * 6);
        this.prayerTimer = 1 + Math.floor(Math.random() * 5);
        this.overheadHPTimer = 0;
        this._queueStomp = false;

        this.initModel(initTile, initHeading);

        this.projectiles = new HunllefProjectiles(scene, gameProperties, data, {
            'modelMap': modelMap,
            'animationKey': modelKey,
            'soundMap': soundMap
        });

        this.tornados = new Tornados(scene, gameProperties, data, {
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
        this.model = this.modelMap['Hunllef']['model'];
        this.model.position.set(initCoords.x + this._offsetModel[0], initCoords.y + this._offsetModel[1], initCoords.z + this._offsetModel[2]);
        this.model.scale.set(this._scaleModel, this._scaleModel, this._scaleModel);
        this.model.rotation.set( ...helpers.deg2RotArray(helpers.headingDirection2Deg(initHeading)) );
        this.model.name = 'boss';
        this.model.visible = this.gameProperties.renderBoss;
        this.scene.add(this.model);
        this.animationHelper = this.modelMap['Hunllef']['animationHelper'];

        // --- clickbox / hull
        const r = 0.8 * this.size * this.gameProperties.tileSize / 2;
        const geometry = new THREE.CylinderGeometry(r, r, this._h, 32); 
        const material = new THREE.MeshBasicMaterial({color: 0xffff00}); 
        this.hull = new THREE.Mesh(geometry, material); 
        this.hull.position.set(initCoords.x, initCoords.y + this._h / 2, initCoords.z);
        this.hull.name = 'bossHull';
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

        if (this.health > 666) {
            this.phase = 1;
        }
        else if (this.health > 332) {
            this.phase = 2;
        }
        else if (this.health > 0) {
            this.phase = 3
        }
        else {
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

        this.soundMap['hunllefHurt'].currentTime = 0;
        this.soundMap['hunllefHurt'].volume = 0.02;
        this.soundMap['hunllefHurt'].play();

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

        this.soundMap['hunllefDeath'].currentTime = 0;
        this.soundMap['hunllefDeath'].volume = 0.02;
        this.soundMap['hunllefDeath'].play();

        this.chatHelper.addMessage(`You win! You ate ${this.data.tracking.foodCount} food and drank ${this.data.tracking.drinkCount} potion doses.`);
        this.chatHelper.addMessage(`Press SHIFT + R to return to the menu.`);
    };

    clear() {
        this.protectionPrayer = null;
        this.tornados.clear();
        this.projectiles.clear();
        this.scene.remove(this.tile);
        this.scene.remove(this.hull);
        this.scene.remove(this.model);
    };

    onAttackedImmediate(style) {
        if (style !== this.protectionPrayer) {
            this.defenceCount ++;
        };
        if (this.defenceCount === 6) {
            this.setProtectionPrayer(style);
            this.defenceCount = 0;
        };
    };

    turnToTarget(target) {
        let prevPosition = this.model.position;
        let prevRotation = this.rotation;
        if (this.queuedAnimations.length) {
            const anim = this.queuedAnimations[this.queuedAnimations.length - 1];
            prevPosition = anim.pos1;
            prevRotation = anim.rot1;
        };
        const targetRotation = helpers.getRotationDegrees(prevPosition, target.model.position);
        if (Math.abs(targetRotation - this.rotation) < 1) {return};
        const array = [
            {'tile': this.tilePosition, 'rotation': prevRotation},
            {'tile': this.tilePosition, 'rotation': targetRotation}
        ];
        this.queueModelMovement(array, 'idle');
    };

    queueModelMovement(array, animation) {
        for (let iArray = 0; iArray < array.length - 1; iArray++) {
            // position sequence
            const posSeq = [];
            const pos0 = helpers.addOffsets(helpers.tile2WorldCoord(array[iArray].tile, this.gameProperties, this.size), this._offsetModel);
            const pos1 = helpers.addOffsets(helpers.tile2WorldCoord(array[iArray + 1].tile, this.gameProperties, this.size), this._offsetModel);
            const r = pos1.clone().sub(pos0.clone());
            let durationPos;
            if (animation === 'walk') {
                durationPos = 0.6375;
            } 
            else if (animation === 'run') {
                durationPos = 0.6375 / 2;
            }
            else {
                durationPos = 0;
            };
            const nFramesPos = Math.ceil(60 * durationPos);
            for (let i = 0; i < nFramesPos; i++) {
                const pos = pos0.clone().add(r.clone().multiplyScalar(i / (nFramesPos - 1)));
                posSeq.push(pos.clone());
            };
            // rotation sequence
            const rotSeq = [];
            const rot0 = array[iArray].rotation;
            let rot1 = array[iArray + 1].rotation;
            if (this.attackTarget) {
                rot1 = helpers.getRotationDegrees(pos1, this.attackTarget.model.position)
            };
            let delta = rot1 - rot0;
            if (Math.abs(delta) === 180) {
                delta = 180;
            }
            else if (Math.abs(delta) > 180) {
                if (delta < 0) {
                    delta += 360;
                }
                else {
                    delta -= 360;
                };
            };
            const durationRot = Math.abs(delta) / 600;
            const nFramesRot = (durationRot === 0) ? 0 : Math.max(Math.ceil(60 * durationRot), 2);
            for (let i = 0; i < nFramesRot; i++) {
                let rot = rot0 + i / (nFramesRot - 1) * delta;
                if (rot >= 360) {rot -= 360};
                if (rot < 0) {rot += 360};
                rotSeq.push(rot);
            };
            // merge
            const animSeq = [];
            const length = Math.max(posSeq.length, rotSeq.length);
            for (let i = 0; i < length; i++) {
                if (i === length - 1) {
                    // last function updates both in case of missed intermediates
                    animSeq.push({
                        'fun': () => {
                            // position update
                            const prevPosition = this.model.position.clone();
                            this.model.position.set(pos1.x, pos1.y, pos1.z);
                            const deltaR = this.model.position.clone().sub(prevPosition.clone());
                            this.hull.position.add(deltaR.clone());
                            // rotation update
                            this.model.rotation.set( ...helpers.deg2RotArray(rot1) );
                            this.rotation = rot1;
                        },
                        'executed': false
                    });
                }
                else {
                    // otherwise, alternate
                    if (i < posSeq.length) {
                        animSeq.push({
                            'fun': () => {
                                // position update
                                const prevPosition = this.model.position.clone();
                                this.model.position.set(posSeq[i].x, posSeq[i].y, posSeq[i].z);
                                const deltaR = this.model.position.clone().sub(prevPosition.clone());
                                this.hull.position.add(deltaR.clone());
                            },
                            'executed': false
                        });
                    };
                    if (i < rotSeq.length) {
                        animSeq.push({
                            'fun': () => {
                                // rotation update
                                this.model.rotation.set( ...helpers.deg2RotArray(rotSeq[i]) );
                                this.rotation = rotSeq[i];
                            },
                            'executed': false
                        });
                    };
                };
            };
            // push
            if (animSeq.length) {
                this.queuedAnimations.push({
                    'seq': animSeq,
                    'duration': durationPos + durationRot,
                    'animation': animation,
                    'timer': new THREE.Clock(),
                    'rot0': rot0,
                    'rot1': rot1,
                    'pos0': pos0,
                    'pos1': pos1
                });
            };
        };
    };

    animateMovement() {
        if (this.queuedAnimations.length) {
            const animation = this.queuedAnimations[0];
            this.animationHelper.setAnimationLoop(animation.animation);
            const ind = Math.min(
                Math.floor((animation.timer.getElapsedTime() / animation.duration) * (animation.seq.length - 1)),
                animation.seq.length - 1
            );
            if (!(animation.seq[ind].executed)) {
                animation.seq[ind].fun();
                animation.seq[ind].executed = true;
            };
            if (ind === animation.seq.length - 1) {
                this.queuedAnimations.shift();
            };
        }
        else {
            this.animationHelper.setAnimationLoop('idle');
        };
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

    attack() {

        if (this.state !== 'active') {return};

        // decrement cooldown
        this.attackTimer = Math.max(this.attackTimer - 1, 0);

        if (this.attackTarget) {

            this.turnToTarget(this.attackTarget);

            // The boss now acts before the player moves, so playerTile is where the
            // player stood at the end of the previous tick (as in the real game).
            const playerTile = this.attackTarget.tilePosition;
            let { underTiles, meleeTiles } = helpers.getAccessoryTiles(this.tilePosition, this.size, this.gameProperties);
            let dist = helpers.getTileDistance(playerTile, underTiles);
            const playerWasUnder = helpers.contains(underTiles, playerTile);
            // if out of range, move
            if (dist > this.stats.attackRange) {
                const prevTile = [ ...this.tilePosition ];
                let prevRotation = this.rotation;
                if (this.queuedAnimations.length) {
                    const anim = this.queuedAnimations[this.queuedAnimations.length - 1];
                    prevRotation = anim.rot1;
                };
                const { directions } = helpers.calculatePath(playerTile, meleeTiles, this.gameProperties);
                this.tilePosition = helpers.getTileRelative(
                    this.tilePosition, 
                    helpers.getOppositeDirection(directions[directions.length - 1])
                );
                const heading = helpers.getHeadingDirection(prevTile, this.tilePosition);
                const rotation = helpers.headingDirection2Deg(heading);
                let { x, y, z } = helpers.tile2WorldCoord(this.tilePosition, this.gameProperties, this.size);
                this.tile.position.set(x, y + this._offsetTile[1], z);
                this.queueModelMovement([
                    {'tile': prevTile, 'rotation': prevRotation}, 
                    {'tile': this.tilePosition, 'rotation': rotation}
                ], 'walk');
            }
            // if player under, move
            else if (playerWasUnder) {
                const prevTile = [ ...this.tilePosition ];
                let prevRotation = this.rotation;
                if (this.queuedAnimations.length) {
                    const anim = this.queuedAnimations[this.queuedAnimations.length - 1];
                    prevRotation = anim.rot1;
                };
                this.tilePosition = helpers.getRandomNeighbor(this.tilePosition, this.size, this.gameProperties);
                const heading = helpers.getHeadingDirection(prevTile, this.tilePosition);
                const rotation = helpers.headingDirection2Deg(heading);
                let { x, y, z } = helpers.tile2WorldCoord(this.tilePosition, this.gameProperties, this.size);
                this.tile.position.set(x, y + this._offsetTile[1], z);
                this.queueModelMovement([
                    {'tile': prevTile, 'rotation': prevRotation}, 
                    {'tile': this.tilePosition, 'rotation': rotation}
                ], 'walk');
                // (removed: _queueStomp one tick early. With the boss moving first,
                // the stomp is decided on the attack tick itself, below.)
            };
            ({ underTiles, meleeTiles } = helpers.getAccessoryTiles(this.tilePosition, this.size, this.gameProperties));
            dist = helpers.getTileDistance(playerTile, underTiles);

            if (this.attackTimer === 3) {
                // switch styles
                if (this.attackCount === 4) {
                    // console.log('*boss changes styles*');
                    this.soundMap['hunllefChange'].volume = 0.2;
                    this.soundMap['hunllefChange'].play();
                    if (this.attackStyle === 'Ranged') {
                        this.attackStyle = 'Magic';
                        this.animationHelper.playAnimation('changeToMagic');
                    } 
                    else {
                        this.attackStyle = 'Ranged';
                        this.animationHelper.playAnimation('changeToRanged');
                    };
                    this.attackCount = 0;
                };
            }; 
            
            // Attack tick. Player under -> stomp (the wiggle above happens the same tick).
            // Otherwise attack only if the step above brought the player into range;
            // if not, attackTimer stays at 0 and the boss attacks on the first tick it is in range.
            if (this.attackTimer === 0 && (playerWasUnder || dist <= this.stats.attackRange)) {
                if (playerWasUnder) {
                    // stomp attack
                    // console.log('*stomp attack*');
                    this.soundMap['hunllefStomp'].volume = 0.2;
                    this.soundMap['hunllefStomp'].play();
                    this.animationHelper.playAnimation('attackStomp');
                    // calculate accuracy and damage ---
                    const { p, M } = this.combatCalc('Melee');
                    let damage = 0;
                    if (Math.random() < p) {
                        damage = Math.floor(Math.random() * (this._stompMaxHit + 1));
                    };
                    // ---
                    this.data.requests.queue.push({
                        'fun': () => {
                            this.attackTarget.takeDamage(damage);
                        },
                        'timer': 2
                    });
                }
                else {
                    // projectile attack or tornados
                    if (this.tornadoTimer <= 0) {
                        // console.log('*tornados*');
                        this.soundMap['hunllefTornado'].volume = 0.2;
                        this.soundMap['hunllefTornado'].play();
                        this.animationHelper.playAnimation('attackSpecial');
                        this.tornadoTimer = 9 + Math.floor(5 * Math.random());
                        if (this.phase === 1) {
                            this.queuedActions.push({
                                'fun': () => {
                                    const playerTile = this.attackTarget.tilePosition;
                                    const {underTiles} = helpers.getAccessoryTiles(this.tilePosition, this.size, this.gameProperties);
                                    const blockedTiles = [playerTile, ...underTiles];
                                    const tile1 = helpers.getRandomTile(1, this.gameProperties, blockedTiles);
                                    blockedTiles.push(tile1);
                                    const tile2 = helpers.getRandomTile(1, this.gameProperties, blockedTiles);
                                    this.tornados.addNewTornado(tile1, this.attackTarget);
                                    this.tornados.addNewTornado(tile2, this.attackTarget);
                                },
                                'timer': 3
                            });
                        } else if (this.phase === 2) {
                            this.queuedActions.push({
                                'fun': () => {
                                    const playerTile = this.attackTarget.tilePosition;
                                    const {underTiles} = helpers.getAccessoryTiles(this.tilePosition, this.size, this.gameProperties);
                                    const blockedTiles = [playerTile, ...underTiles];
                                    const tile1 = helpers.getRandomTile(1, this.gameProperties, blockedTiles);
                                    blockedTiles.push(tile1);
                                    const tile2 = helpers.getRandomTile(1, this.gameProperties, blockedTiles);
                                    blockedTiles.push(tile2);
                                    const tile3 = helpers.getRandomTile(1, this.gameProperties, blockedTiles);
                                    this.tornados.addNewTornado(tile1, this.attackTarget);
                                    this.tornados.addNewTornado(tile2, this.attackTarget);
                                    this.tornados.addNewTornado(tile3, this.attackTarget);
                                },
                                'timer': 3
                            });
                        } else if (this.phase === 3) {
                            this.queuedActions.push({
                                'fun': () => {
                                    const playerTile = this.attackTarget.tilePosition;
                                    const {underTiles} = helpers.getAccessoryTiles(this.tilePosition, this.size, this.gameProperties);
                                    const blockedTiles = [playerTile, ...underTiles];
                                    const tile1 = helpers.getRandomTile(1, this.gameProperties, blockedTiles);
                                    blockedTiles.push(tile1);
                                    const tile2 = helpers.getRandomTile(1, this.gameProperties, blockedTiles);
                                    blockedTiles.push(tile2);
                                    const tile3 = helpers.getRandomTile(1, this.gameProperties, blockedTiles);
                                    blockedTiles.push(tile3);
                                    const tile4 = helpers.getRandomTile(1, this.gameProperties, blockedTiles);
                                    this.tornados.addNewTornado(tile1, this.attackTarget);
                                    this.tornados.addNewTornado(tile2, this.attackTarget);
                                    this.tornados.addNewTornado(tile3, this.attackTarget);
                                    this.tornados.addNewTornado(tile4, this.attackTarget);
                                },
                                'timer': 3
                            });
                        };
                    } 
                    else {
                        // console.log('*projectile attack*');
                        if (this.attackStyle === 'Magic') {
                            if (this.prayerTimer <= 0) {
                                this.projectiles.addNewProjectile(this.model, this.attackTarget.model, 'Prayer');
                                this.data.requests.queue.push({
                                    'fun': () => {
                                        this.attackTarget.setProtectionPrayer(null);
                                        this.data.requests.protectionPrayer = null;
                                        this.attackTarget.setOffensivePrayer(null);
                                        this.data.requests.offensivePrayer = null;
                                        this.attackTarget.setAttackTarget(null);
                                    },
                                    'timer': 2
                                });
                                this.prayerTimer = 2 + Math.floor(4 * Math.random());
                            }
                            else {
                                this.projectiles.addNewProjectile(this.model, this.attackTarget.model, 'Magic');
                                this.prayerTimer --;
                            };
                        }
                        else {
                            this.projectiles.addNewProjectile(this.model, this.attackTarget.model, 'Ranged');
                        };
                        this.animationHelper.playAnimation('attackProjectile');
                        // calculate accuracy and damage ---
                        const { p, M } = this.combatCalc(this.attackStyle);
                        const prayedAgainst = this.attackTarget.protectionPrayer === this.attackStyle;
                        let damage = 0;
                        if (Math.random() < p) {
                            if (prayedAgainst) {
                                damage = Math.floor(Math.random() * (this._projectileMaxHitReduced + 1));
                            }
                            else {
                                damage = Math.floor(Math.random() * (this._projectileMaxHit + 1));
                            };
                        };
                        // ---
                        this.data.requests.queue.push({
                            'fun': () => {
                                this.attackTarget.takeDamage(damage, prayedAgainst);
                            },
                            'timer': 2
                        });
                        this.tornadoTimer --;
                    };
                    this.attackCount ++;
                };
                this.attackTimer = this.stats.attackCooldown;
            };

        };

    };

    combatCalc(style) {
        if (style === 'Ranged') {
            // effective levels
            let effLvlA = this.stats.lvlRanged;
            let effLvlS = this.stats.lvlRanged;
            let effLvlD = this.attackTarget.stats.lvlDefence;
            // defender's defence-boosting prayer
            if (['Rigour', 'Piety', 'Augury'].some(pr => pr === this.attackTarget.offensivePrayer)) {
                effLvlD = Math.floor(1.25 * effLvlD);
            }
            else if (this.attackTarget.offensivePrayer === 'Chivalry') {
                effLvlD = Math.floor(1.20 * effLvlD);
            }
            else if (['Deadeye', 'MysticVigour'].some(pr => pr === this.attackTarget.offensivePrayer)) {
                effLvlD = Math.floor(1.05 * effLvlD);
            };
            // boss style is controlled
            effLvlA += 9;
            effLvlS += 9;
            // player style is neither defensive nor controlled (forced)
            effLvlD += 8;
            // equipment bonuses
            let bonA = this.stats.rangedAttackBonus;
            let bonS = this.stats.rangedStrengthBonus;
            // calculate max hit and attack roll
            let mar = effLvlA * (bonA + 64);
            let mh = Math.floor(effLvlS * (bonS + 64) / 640 + 0.5);
            // calculate max defence roll
            let mdr = effLvlD * (this.attackTarget.stats[this.attackTarget.attackStyle].rangedDefenceBonus + 64);
            // calculate accuracy
            let p;
            if (mar > mdr) {
                p = 1 - (mdr + 2) / (2 * (mar + 1));
            }
            else {
                p = mar / (2 * (mdr + 1));
            };
            return {'p': p, 'M': mh};
        }
        else if (style === 'Melee') {
            // effective levels
            let effLvlA = this.stats.lvlAttack;
            let effLvlS = this.stats.lvlStrength;
            let effLvlD = this.attackTarget.stats.lvlDefence;
            // defender's defence-boosting prayer
            if (['Rigour', 'Piety', 'Augury'].some(pr => pr === this.attackTarget.offensivePrayer)) {
                effLvlD = Math.floor(1.25 * effLvlD);
            }
            else if (this.attackTarget.offensivePrayer === 'Chivalry') {
                effLvlD = Math.floor(1.20 * effLvlD);
            }
            else if (['Deadeye', 'MysticVigour'].some(pr => pr === this.attackTarget.offensivePrayer)) {
                effLvlD = Math.floor(1.05 * effLvlD);
            };
            // boss style is controlled
            effLvlA += 9;
            effLvlS += 9;
            // player style is neither defensive nor controlled (forced)
            effLvlD += 8;
            // equipment bonuses
            let bonA = this.stats.meleeAttackBonus;
            let bonS = this.stats.meleeStrengthBonus;
            // calculate max hit and attack roll
            let mar = effLvlA * (bonA + 64);
            let mh = Math.floor(effLvlS * (bonS + 64) / 640 + 0.5); // should be 68
            // calculate max defence roll (rolls off crush?)
            let mdr = effLvlD * (this.attackTarget.stats[this.attackTarget.attackStyle].crushDefenceBonus + 64);
            // calculate accuracy
            let p;
            if (mar > mdr) {
                p = 1 - (mdr + 2) / (2 * (mar + 1));
            }
            else {
                p = mar / (2 * (mdr + 1));
            };
            return {'p': p, 'M': mh};
        }
        else if (style === 'Magic') {
            // effective levels
            let effLvlA = this.stats.lvlMagic;
            let effLvlD = Math.floor(0.7 * this.attackTarget.stats.lvlMagic + 0.3 * this.attackTarget.stats.lvlDefence);
            let mh = 68; // I think?
            // defender's defence-boosting prayer (not sure about this)
            if (this.attackTarget.offensivePrayer === 'Augury') {
                effLvlD = Math.floor(1.25 * effLvlD);
            }
            else if (this.attackTarget.offensivePrayer === 'MysticVigour') {
                effLvlD = Math.floor(1.05 * effLvlD);
            }
            else if (['Piety', 'Rigour'].some(pr => pr === this.attackTarget.offensivePrayer)) {
                effLvlD = Math.floor(0.7 * Math.floor(1.25 * this.attackTarget.stats.lvlDefence) + 0.3 * this.attackTarget.stats.lvlMagic);
            }
            else if (this.attackTarget.offensivePrayer === 'Chivalry') {
                effLvlD = Math.floor(0.7 * Math.floor(1.20 * this.attackTarget.stats.lvlDefence) + 0.3 * this.attackTarget.stats.lvlMagic);
            }
            else if (this.attackTarget.offensivePrayer === 'Deadeye') {
                effLvlD = Math.floor(0.7 * Math.floor(1.05 * this.attackTarget.stats.lvlDefence) + 0.3 * this.attackTarget.stats.lvlMagic);
            };
            // boss style is controlled
            effLvlA += 9;
            // player style is neither defensive nor controlled (forced)
            effLvlD += 8;
            // equipment bonuses
            let bonA = this.stats.magicAttackBonus;
            // calculate max attack roll
            let mar = effLvlA * (bonA + 64);
            // calculate max defence roll
            let mdr = effLvlD * (this.attackTarget.stats[this.attackTarget.attackStyle].magicDefenceBonus + 64);
            // calculate accuracy
            let p;
            if (mar > mdr) {
                p = 1 - (mdr + 2) / (2 * (mar + 1));
            }
            else {
                p = mar / (2 * (mdr + 1));
            };
            return {'p': p, 'M': mh};
        };
    };

};