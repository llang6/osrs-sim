import * as THREE from 'three';
import * as helpers from './helpers.js';
import { PlayerProjectiles } from './BasicProjectiles.js';


export class Player {

    _offsetTile = [0, 0.1, 0];
    _offsetModel = [0, 0.15, 0];
    _scaleModel = 0.04;
    _h = 8; // hull height
    _overheadOffsetY = 5.5; // from half hull height to bottom of overhead
    _overheadHPOffsetY = 5;
    _hitsplatOffsetY = 0; // from half hull height to center of main hitsplat

    constructor(scene, gameProperties, data, chatHelper, modelMap, modelKey, soundMap, 
        initTile, initHeading, initAttackStyle, stats, options=null) {
        
        this.scene = scene;
        this.gameProperties = gameProperties;
        this.data = data;
        this.chatHelper = chatHelper;
        this.modelMap = modelMap;
        this.modelKey = modelKey;
        this.soundMap = soundMap;

        this.tilePosition = initTile;
        this.model = null;
        this.rotation = helpers.headingDirection2Deg(initHeading);
        this.targetRotation = this.rotation;
        this.path = [];
        this.queuedPath = [];

        this.hitsplats = [];
        this.queuedActions = [];
        this.state = 'active';

        this.stats = stats;
        this.options = options;

        this.health = this.stats.lvlHitpoints;
        this.prayerPoints = this.stats.lvlPrayer;
        if (this.options && this.options.fight === 'skipToPhase3') {
            this.health = Math.floor(this.stats.lvlHitpoints / 2);
            this.prayerPoints = Math.floor(this.stats.lvlPrayer / 2);
        };
        this.prayerDrainBlocked = true;
        this.prayerDrainCounter = 0;
        this.runEnergy = 10000;

        this.attackStyle = initAttackStyle;
        this.attackTarget = null;
        this.lastAttackTarget = null;
        this.protectionPrayer = null;
        this.offensivePrayer = null;
        this.isRun = true;

        this.attackTimer = 0;
        this.foodTimer = 0;
        this.potionTimer = 0;
        this.staminaTimer = 0;
        this.runRegenTimer = 0;
        this.healthRegenTimer = 0;
        this.overheadHPTimer = 0;

        this.initPlayer(initTile, initHeading, initAttackStyle);

        this.projectiles = new PlayerProjectiles(scene, gameProperties, data, {
            'modelMap': modelMap,
            'animationKey': modelKey,
            'soundMap': soundMap
        });
    };

    initPlayer(initTile, initHeading, initStyle) {
        // --- tile
        const initCoords = helpers.tile2WorldCoord(initTile, this.gameProperties);
        const tileGeometry = new THREE.BoxGeometry(this.gameProperties.tileSize, this.gameProperties.tileSize, 0.001);
        const tileEdges = new THREE.EdgesGeometry(tileGeometry);
        const tileLineMaterial = new THREE.LineBasicMaterial({color: 0xFFFF00});
        this.tile = new THREE.LineSegments(tileEdges, tileLineMaterial);
        this.tile.rotation.x = -0.5 * Math.PI;
        this.tile.position.set(initCoords.x, initCoords.y + this._offsetTile[1], initCoords.z);
        this.tile.visible = this.gameProperties.renderTiles;
        this.scene.add(this.tile);
    
        // --- model and animations
        let name;
        if (initStyle === 'Melee') {
            name = 'Warrior';
        }
        else if (initStyle === 'Ranged') {
            name = 'Ranger';
        }
        else if (initStyle === 'Magic') {
            name = 'Mage';
        };
        this.model = this.modelMap[name]['model'];
        this.model.position.set(initCoords.x + this._offsetModel[0], initCoords.y + this._offsetModel[1], initCoords.z + this._offsetModel[2]);
        this.model.scale.set(this._scaleModel, this._scaleModel, this._scaleModel);
        this.model.rotation.set( ...helpers.deg2RotArray(helpers.headingDirection2Deg(initHeading)) );
        this.model.name = 'player';
        this.model.visible = this.gameProperties.renderPlayer;
        this.scene.add(this.model);
        this.animationHelper = this.modelMap[name]['animationHelper'];

        // --- clickbox / hull
        const r = this.gameProperties.tileSize / 2;
        const geometry = new THREE.CylinderGeometry(r, r, this._h, 32); 
        const material = new THREE.MeshBasicMaterial({color: 0xffff00}); 
        this.hull = new THREE.Mesh(geometry, material); 
        this.hull.position.set(initCoords.x, initCoords.y + this._h / 2, initCoords.z);
        this.hull.name = 'playerHull';
        this.hull.visible = false;
        this.scene.add(this.hull);
    };

    changeAttackStyle(style) {
        if (this.state !== 'active') {return};
        if (this.attackStyle !== style) {
            this.setAttackTarget(null);
            this.attackStyle = style;
            let name;
            if (style === 'Melee') {
                name = 'Warrior';
            }
            else if (style === 'Ranged') {
                name = 'Ranger';
            }
            else if (style === 'Magic') {
                name = 'Mage';
            };
            const newModel = this.modelMap[name]['model'];
            newModel.position.set(this.model.position.x, this.model.position.y, this.model.position.z);
            newModel.scale.set(this._scaleModel, this._scaleModel, this._scaleModel);
            newModel.rotation.set( ...helpers.deg2RotArray(this.rotation) );
            newModel.name = 'player';
            newModel.visible = this.gameProperties.renderPlayer;
            this.scene.remove(this.model);
            this.scene.add(newModel);
            this.model = newModel;
            this.animationHelper = this.modelMap[name]['animationHelper'];
        };
    };

    setProtectionPrayer(prayer) {
        if ((this.state !== 'active') || (prayer && (this.prayerPoints === 0))) {return};
        if (this.protectionPrayer !== prayer) {
            this.protectionPrayer = prayer;
            if (!this.protectionPrayer && !this.offensivePrayer) {
                this.prayerDrainBlocked = true;
            };
        };
    };

    setOffensivePrayer(prayer) {
        if ((this.state !== 'active') || (prayer && (this.prayerPoints === 0))) {return};
        if (this.offensivePrayer !== prayer) {
            this.offensivePrayer = prayer;
            if (!this.protectionPrayer && !this.offensivePrayer) {
                this.prayerDrainBlocked = true;
            };
        };
    };

    drainPrayer() {
        if ((this.state !== 'active') || (this.prayerPoints === 0)) {return};
        if (this.options && this.options.infinitePrayer) {return};
        const drainEffects = {
            'protectMelee': 12,
            'protectMagic': 12,
            'protectRanged': 12,
            'Deadeye': 12,
            'Rigour': 24,
            'MysticVigour': 12,
            'Augury': 24,
            'Chivalry': 24,
            'Piety': 24
        };
        if (this.prayerDrainBlocked) {
            // ensures prayers begin draining 1 tick after they are activated
            // i.e., makes 1-tick-flicking possible
            this.prayerDrainBlocked = false;
        }
        else {
            let drainEffect = 0;
            let prayerBonus = 0;
            if (this.stats.combatOverride && this.stats.Custom.prayerBonus) {
                prayerBonus = this.stats.Custom.prayerBonus;
            }
            else if (this.stats[this.attackStyle] && this.stats[this.attackStyle].prayerBonus) {
                prayerBonus = this.stats[this.attackStyle].prayerBonus;
            };
            const drainResistance = 60 + 2 * prayerBonus;
            if (this.protectionPrayer) {
                drainEffect += drainEffects[`protect${this.protectionPrayer}`];
            };
            if (this.offensivePrayer) {
                drainEffect += drainEffects[this.offensivePrayer];
            };
            this.prayerDrainCounter += drainEffect;
            if (this.prayerDrainCounter >= drainResistance) {
                this.prayerPoints = Math.max(this.prayerPoints - 1, 0);
                this.prayerDrainCounter -= drainResistance;
                if (this.prayerPoints === 0) {
                    this.prayerDrainCounter = 0;
                    this.soundMap['prayerDepleted'].play();
                    this.setProtectionPrayer(null);
                    this.data.requests.protectionPrayer = null;
                    this.setOffensivePrayer(null);
                    this.data.requests.offensivePrayer = null;
                    this.chatHelper.addMessage('You have run out of prayer points, you can recharge at an altar.');
                };
            };
        };
    };

    drainRun() {
        if (this.state !== 'active') {return};
        if (this.options && this.options.infiniteRun) {return};
        // for simplicity, you are assumed to weigh 34 kg and have 99 agility
        const weight = 34;
        const agility = 99;
        let lost = Math.floor(60 + 67 * Math.min(Math.max(weight, 0), 64) / 64) * (1 - agility / 300);
        if (this.staminaTimer > 0) {
            lost = Math.floor(0.3 * lost);
        };
        this.staminaTimer = Math.max(this.staminaTimer - 1, 0);
        this.runEnergy = Math.max(this.runEnergy - lost, 0);
        if (this.runEnergy === 0) {
            this.isRun = false;
        };
    };

    recoverRun() {
        if (this.state !== 'active') {return};
        const agility = 99;
        const gain = Math.floor(agility / 10) + 15;
        this.runEnergy = Math.min(this.runEnergy + gain, 10000);
    };

    setPath(path) {
        if (this.state !== 'active') {return};
        this.path = path;
    };

    setAttackTarget(target) {
        if (this.state !== 'active') {return};
        this.attackTarget = target;
        if (target) {
            this.lastAttackTarget = target;
            //---
            console.log('target.tilePosition:', target.tilePosition);
            const {meleeTiles} = helpers.getAccessoryTiles(target.tilePosition, target.size, this.gameProperties);
            const {pathToTarget} = helpers.calculatePath(this.tilePosition, meleeTiles, this.gameProperties);
            this.setPath(pathToTarget);
            //---
        };
    };

    toggleRun() {
        if ((this.state !== 'active') || (!this.isRun && (this.runEnergy < 100))) {return};
        this.isRun = !(this.isRun);
    };

    eatFood() {
        if (this.state !== 'active') {return};
        if (this.foodTimer > 0) {return};
        this.setAttackTarget(null);
        this.health = Math.min(this.health + 20, this.stats.lvlHitpoints);
        this.foodTimer += 3;
        if (this.attackTimer > 0) {
            this.attackTimer += 3;
        };
        this.animationHelper.playAnimation('eat');
        this.data.tracking.foodCount += 1;
        this.soundMap['eat'].currentTime = 0;
        this.soundMap['eat'].volume = 0.04;
        this.soundMap['eat'].play();
    };

    drinkPotion() {
        if (this.state !== 'active') {return};
        if (this.potionTimer > 0) {return};
        this.setAttackTarget(null);
        this.prayerPoints = Math.min(this.prayerPoints + (7 + Math.floor(this.stats.lvlPrayer / 4)), this.stats.lvlPrayer);
        this.runEnergy = Math.min(this.runEnergy + 4000, 10000);
        this.staminaTimer = 200; // 2 minutes
        this.potionTimer += 3;
        this.foodTimer += 3;
        this.animationHelper.playAnimation('eat');
        this.data.tracking.drinkCount += 1;
        this.soundMap['drink'].currentTime = 0;
        this.soundMap['drink'].volume = 0.02;
        this.soundMap['drink'].play();
    };

    decrementTimers() {
        this.foodTimer = Math.max(this.foodTimer - 1, 0);
        this.potionTimer = Math.max(this.potionTimer - 1, 0);
    };

    recoverHitpoints() {
        if (this.state !== 'active') {return};
        this.healthRegenTimer --;
        if (this.healthRegenTimer === 0) {
            this.health = Math.min(this.health + 1, this.lvlHitpoints);
            this.healthRegenTimer = 100;
        };
    };

    takeDamage(value, prayedAgainst=false, overhit=false) {
        if (this.state !== 'active') {return};

        const damageValue = overhit ? value : Math.min(this.health, value);
        this.health -= damageValue;

        if (value === 0) {
            this.soundMap['playerDamageBlock'].currentTime = 0;
            this.soundMap['playerDamageBlock'].play();
        }
        else if (value > 0) {
            const soundInd = 1 + Math.floor(Math.random() * 4);
            this.soundMap[`playerDamage${soundInd}`].currentTime = 0;
            this.soundMap[`playerDamage${soundInd}`].play();
        };

        this.animationHelper.playAnimation('damage');

        let indexPosition = 0;
        if (this.hitsplats.length) {
            indexPosition = (this.hitsplats[this.hitsplats.length - 1].indexPosition + 1) % 4;
        };
        this.hitsplats.push({
            'value': damageValue,
            'prayedAgainst': prayedAgainst,
            'indexPosition': indexPosition,
            'timer': new THREE.Clock(),
            'duration': 1
        });

        this.overheadHPTimer = 5;

        if (this.health === 0) {
            if (this.options && this.options.invincibility) {
                this.health += this.stats.lvlHitpoints;
                let indexPosition = 0;
                if (this.hitsplats.length) {
                    indexPosition = (this.hitsplats[this.hitsplats.length - 1].indexPosition + 1) % 4;
                };
                this.hitsplats.push({
                    'value': -this.stats.lvlHitpoints,
                    'prayedAgainst': false,
                    'indexPosition': indexPosition,
                    'timer': new THREE.Clock(),
                    'duration': 1
                });
                this.chatHelper.addMessage('You should have died, but you are invincible.');
            }
            else {
                this.queuedActions.push({
                    'fun': () => {
                        this.die();
                    },
                    'timer': 1
                });
            };
        };
    };

    die() {
        this.setProtectionPrayer(null);
        this.data.requests.protectionPrayer = null;
        this.setOffensivePrayer(null);
        this.data.requests.offensivePrayer = null;
        this.state = 'inactive';
        this.animationHelper.playAnimation('death');

        // this.soundMap['playerDie'].currentTime = 0;
        // this.soundMap['playerDie'].volume = 0.5;
        // this.soundMap['playerDie'].play();

        this.chatHelper.addMessage(`Oh dear, you are dead!`);
        this.chatHelper.addMessage(`Press SHIFT + R to return to the menu.`);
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

    handlePreAttack() {
        if (this.state !== 'active') {return};
        if (this.attackTarget) {
            let { meleeTiles, underTiles } = helpers.getAccessoryTiles(this.attackTarget.tilePosition, this.attackTarget.size, this.gameProperties);
            const d = helpers.getTileDistance(this.tilePosition, underTiles);
            const outOfRange = d > this.stats[this.attackStyle].attackRange;
            const onCorner = (this.stats[this.attackStyle].attackRange === 1) && !(helpers.contains(meleeTiles, this.tilePosition));
            if (outOfRange || onCorner) {
                const { pathToTarget } = helpers.calculatePath(this.tilePosition, meleeTiles, this.gameProperties);
                this.setPath(pathToTarget);
            }
            //---
            else {
                this.setPath([]);
            };
            //---
        };
    };

    getMovementSpeed(walkOrRun) {
        const baseSpeed = this.gameProperties.tileSize / this.gameProperties.tickLength;
        let speed = baseSpeed;
        if (this.rotation !== this.targetRotation) {
            speed = baseSpeed / 2;
        };
        if (this.queuedPath.filter(step => step.isMovement).length < 3) {
            // animations are only falling behind a little at most --> normal speed
        } else if (this.queuedPath.filter(step => step.isMovement).length === 3) {
            // animations are starting to fall behind --> speed up
            speed = speed * 1.5;
        } else if (this.queuedPath.filter(step => step.isMovement).length > 3) {
            // animations are seriously falling behind --> speed up a lot
            speed = speed * 2;
        };
        if (walkOrRun === 'run') {
            speed *= 2;
        };
        return speed;
    };

    getDeltaRotation(rot0, rot1) {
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
        return delta;
    };
        
    moveTrueTile() {
        if (this.state !== 'active') {return};
        if (this.path.length) {
            if (this.isRun && (this.path.length > 1) && this.runEnergy) {
                // run
                // --- first move
                const tile0 = [ ...this.tilePosition ];
                const pos0 = helpers.addOffsets(helpers.tile2WorldCoord(tile0, this.gameProperties), this._offsetModel);
                let rotation0 = this.rotation;
                if (this.queuedPath.length) {
                    const step = this.queuedPath[this.queuedPath.length - 1];
                    rotation0 = step.rotation1;
                };
                const tile1 = this.path.shift();
                const pos1 = helpers.addOffsets(helpers.tile2WorldCoord(tile1, this.gameProperties), this._offsetModel);
                let rotation1 = helpers.headingDirection2Deg(helpers.getHeadingDirection(tile0, tile1));
                if (this.attackTarget) {
                    rotation1 = helpers.getRotationDegrees(pos1, this.attackTarget.model.position)
                };
                this.queuedPath.push({
                    'pos0': pos0,
                    'rotation0': rotation0,
                    'pos1': pos1,
                    'rotation1': rotation1,
                    'movementType': 'run',
                    'isMovement': !pos0.equals(pos1),
                    'isRotation': rotation0 !== rotation1,
                    'clock': new THREE.Clock()
                });
                // --- second move
                this.tilePosition = this.path.shift();
                const pos2 = helpers.addOffsets(helpers.tile2WorldCoord(this.tilePosition, this.gameProperties), this._offsetModel);
                let rotation2 = helpers.headingDirection2Deg(helpers.getHeadingDirection(tile1, this.tilePosition));
                if (this.attackTarget) {
                    rotation2 = helpers.getRotationDegrees(pos2, this.attackTarget.model.position)
                };
                this.queuedPath.push({
                    'pos0': pos1,
                    'rotation0': rotation1,
                    'pos1': pos2,
                    'rotation1': rotation2,
                    'movementType': 'run',
                    'isMovement': !pos1.equals(pos2),
                    'isRotation': rotation1 !== rotation2,
                    'clock': new THREE.Clock()
                });
                // --- drain run
                this.drainRun();
            } 
            else {
                // walk
                // --- first (only) move
                const tile0 = [ ...this.tilePosition ];
                const pos0 = helpers.addOffsets(helpers.tile2WorldCoord(tile0, this.gameProperties), this._offsetModel);
                let rotation0 = this.rotation;
                if (this.queuedPath.length) {
                    const step = this.queuedPath[this.queuedPath.length - 1];
                    rotation0 = step.rotation1;
                };
                this.tilePosition = this.path.shift();
                const pos1 = helpers.addOffsets(helpers.tile2WorldCoord(this.tilePosition, this.gameProperties), this._offsetModel);
                let rotation1 = helpers.headingDirection2Deg(helpers.getHeadingDirection(tile0, this.tilePosition));
                if (this.attackTarget) {
                    rotation1 = helpers.getRotationDegrees(pos1, this.attackTarget.model.position)
                };
                this.queuedPath.push({
                    'pos0': pos0,
                    'rotation0': rotation0,
                    'pos1': pos1,
                    'rotation1': rotation1,
                    'movementType': 'walk',
                    'isMovement': !pos0.equals(pos1),
                    'isRotation': rotation0 !== rotation1,
                    'clock': new THREE.Clock()
                });                
            };
            // --- set visible true tile
            let { x, y, z } = helpers.tile2WorldCoord(this.tilePosition, this.gameProperties);
            this.tile.position.set(x, y + this._offsetTile[1], z);
        };
    };

    turnToTarget(target) {
        if (this.state !== 'active') {return};
        let pos0 = this.model.position;
        let rotation0 = this.rotation;
        if (this.queuedPath.length) {
            const step = this.queuedPath[this.queuedPath.length - 1];
            pos0 = step.pos1;
            rotation0 = step.rotation1;
        };
        const targetRotation = helpers.getRotationDegrees(pos0, target.model.position);
        if (Math.abs(targetRotation - this.rotation) < 1) {return};
        this.queuedPath.push({
            'pos0': pos0,
            'rotation0': rotation0,
            'pos1': pos0,
            'rotation1': targetRotation,
            'movementType': 'idle',
            'isMovement': false,
            'isRotation': rotation0 !== targetRotation,
            'clock': new THREE.Clock()
        });
    };

    animateMovement(delta) {
        if (this.state !== 'active') {return};

        if (this.queuedPath.length) {
            
            const step = this.queuedPath[0];
            
            // set looping animation
            this.animationHelper.setAnimationLoop(step.movementType);

            // get delta time
            // const delta = step.clock.getDelta();
            //console.log('delta =', delta);

            // position update
            let posDone = !step.isMovement;
            if (step.isMovement && !posDone) {
                const currPos = this.model.position.clone();
                //console.log('current position:', currPos);
                const targetPos = step.pos1.clone();
                //console.log('target position:', targetPos);
                const deltaPos = step.pos1.clone().sub(step.pos0.clone());
                //console.log('delta position:', deltaPos);
                const movementSpeed = this.getMovementSpeed(step.movementType);
                //console.log('movementSpeed:', movementSpeed);
                let dx = 0;
                let dz = 0;
                if (deltaPos.x > 0) {
                    dx = Math.min(movementSpeed * delta, targetPos.x - currPos.x);
                } else if (deltaPos.x < 0) {
                    dx = Math.max(- movementSpeed * delta, targetPos.x - currPos.x);
                };
                if (deltaPos.z > 0) {
                    dz = Math.min(movementSpeed * delta, targetPos.z - currPos.z);
                } else if (deltaPos.z < 0) {
                    dz = Math.max(- movementSpeed * delta, targetPos.z - currPos.z);
                };
                //console.log('dz:', dz);
                this.model.position.x += dx;
                this.model.position.z += dz;
                this.hull.position.x += dx;
                this.hull.position.z += dz;
                if (this.model.position.equals(targetPos)) {posDone = true};
            };
            
            // rotation update
            let rotDone = !step.isRotation;
            if (step.isRotation && !rotDone) {
                const rotSpeed = 215 / this.gameProperties.tickLength; // degrees / s
                this.targetRotation = step.rotation1;
                const deltaRotation = this.getDeltaRotation(this.rotation, this.targetRotation);
                let newRotation = this.rotation;
                if (deltaRotation > 0) {
                    newRotation += rotSpeed * delta;
                } else if (deltaRotation < 0) {
                    newRotation -= rotSpeed * delta;
                };
                if (newRotation >= 360) {newRotation -= 360};
                if (newRotation < 0) {newRotation += 360};
                if (Math.abs(this.getDeltaRotation(newRotation, this.targetRotation)) < 5) {
                    newRotation = this.targetRotation;
                };
                this.rotation = newRotation;
                this.model.rotation.set( ...helpers.deg2RotArray(this.rotation) );
                if (this.rotation === this.targetRotation) {rotDone = true};
            };
        
            // last run?
            if (posDone && rotDone) {
                this.queuedPath.shift();
            };
        }
        else {
            this.animationHelper.setAnimationLoop('idle');
        };
        this.animationHelper.update();
    };

    attack() {

        if (this.state !== 'active') {return};

        this.attackTimer --;

        if (this.attackTarget) {

            if (this.attackTarget.state !== 'active') {
                // stop attacking a dead npc
                this.setAttackTarget(null);
                return;
            };

            this.turnToTarget(this.attackTarget);

            let { meleeTiles, underTiles } = helpers.getAccessoryTiles(this.attackTarget.tilePosition, this.attackTarget.size, this.gameProperties);
            const d = helpers.getTileDistance(this.tilePosition, underTiles);
            let attackRange;
            if (this.stats.combatOverride && this.stats.Custom.attackRange) {
                attackRange = this.stats.Custom.attackRange;
            } 
            else if (this.stats[this.attackStyle].attackRange) {
                attackRange = this.stats[this.attackStyle].attackRange;
            };
            const outOfRange = d > attackRange;
            const onCorner = (attackRange === 1) && !(helpers.contains(meleeTiles, this.tilePosition));

            if (!(outOfRange) && !(onCorner)) {

                this.path = [];

                if (this.attackTimer <= 0) {

                    // attack
                    let delay;
                    if (this.attackStyle === 'Melee') {
                        this.animationHelper.playAnimation('attackMeleeSlash_alt');
                        this.soundMap['slash'].play();
                        delay = 1;
                    }
                    else if (this.attackStyle === 'Ranged') {
                        this.animationHelper.playAnimation('attackRanged');
                        this.soundMap['playerShoot'].play();
                        delay = (d <= 2) ? 2 : 3;
                        this.projectiles.addNewProjectile(this.hull, this.attackTarget.hull, 'Ranged', delay);
                    }
                    else if (this.attackStyle === 'Magic') {
                        this.animationHelper.playAnimation('attackMagic_alt');
                        this.soundMap['magic_cast'].currentTime = 0;
                        this.soundMap['magic_cast'].volume = 0.02;
                        this.soundMap['magic_cast'].play();
                        delay = (d <= 2) ? 2 : 3;
                        this.data.requests.queue.push({
                            'fun': () => {
                                this.soundMap['magic_impact'].currentTime = 0;
                                this.soundMap['magic_impact'].volume = 0.02;
                                this.soundMap['magic_impact'].play();
                            },
                            'timer': delay
                        });
                        this.projectiles.addNewProjectile(this.hull, this.attackTarget.hull, 'Magic', delay);
                    };

                    let damage = 0;
                    if (this.stats.combatOverride) {
                        const acc = this.stats.Custom.accuracy ? this.stats.Custom.accuracy : this.stats[this.attackStyle].accuracy;
                        const minHit = this.stats.Custom.minHit !== undefined ? this.stats.Custom.minHit : this.stats[this.attackStyle].minHit;
                        const maxHit = this.stats.Custom.maxHit ? this.stats.Custom.maxHit : this.stats[this.attackStyle].maxHit;
                        if (Math.random() < acc) {
                            damage = minHit + Math.floor(Math.random() * (maxHit - minHit + 1));
                            damage = Math.min(Math.max(damage, 1), this.attackTarget.health);
                        };
                    }
                    else {
                        const { p, M } = this.gauntletCombatCalc();
                        if (Math.random() < p) {
                            damage = Math.min(Math.max(Math.floor(Math.random() * (M + 1)), 1), this.attackTarget.health);
                        };
                    };
                    if (this.attackTarget.name.slice(0, 9) === 'VoidFlare') {
                        damage = 71;
                    };

                    const prayedAgainst = this.attackTarget.protectionPrayer === this.attackStyle;
                    if (prayedAgainst) {damage = 0};

                    const currentTarget = this.attackTarget;
                    this.data.requests.queue.push({
                        'fun': () => {
                            currentTarget.takeDamage(damage, prayedAgainst);
                        },
                        'timer': delay
                    });

                    this.attackTarget.onAttackedImmediate(this.attackStyle); // send immediate signal to target that it was attacked
                    
                    let attackCooldown;
                    if (this.stats.combatOverride && this.stats.Custom.attackCooldown) {
                        attackCooldown = this.stats.Custom.attackCooldown;
                    }
                    else if (this.stats[this.attackStyle].attackCooldown) {
                        attackCooldown = this.stats[this.attackStyle].attackCooldown;
                    };
                    this.attackTimer = attackCooldown;
                    if (this.attackTarget.name.slice(0, 9) === 'VoidFlare') {
                        this.attackTimer = 2;
                    };
                    
                };

            };

        };

    };

    gauntletCombatCalc() {
        // simplified combat calculations that work for the Gauntlet    
        if (this.attackStyle === 'Ranged') {
            // effective levels
            let effLvlA = this.stats.lvlRanged;
            let effLvlS = this.stats.lvlRanged;
            let effLvlD = this.attackTarget.stats.lvlDefence;
            // prayer
            if (this.offensivePrayer === 'Rigour') {
                effLvlA = Math.floor(1.20 * effLvlA);
                effLvlS = Math.floor(1.23 * effLvlS); 
            }
            else if (this.offensivePrayer === 'Deadeye') {
                effLvlA = Math.floor(1.18 * effLvlA);
                effLvlS = Math.floor(1.18 * effLvlS);
            };
            // player style is rapid (forced)
            effLvlA += 8;
            effLvlS += 8;
            // boss style is controlled
            effLvlD += 9;
            // equipment bonuses
            let bonA = this.stats['Ranged'].rangedAttackBonus;
            let bonS = this.stats['Ranged'].rangedStrengthBonus;
            // calculate max hit and attack roll
            let mar = effLvlA * (bonA + 64);
            let mh = Math.floor(effLvlS * (bonS + 64) / 640 + 0.5);
            // calculate max defence roll
            let mdr = effLvlD * (this.attackTarget.stats.rangedStandardDefenceBonus + 64);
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
        else if (this.attackStyle === 'Melee') {
            // effective levels
            let effLvlA = this.stats.lvlAttack;
            let effLvlS = this.stats.lvlStrength;
            let effLvlD = this.attackTarget.stats.lvlDefence;
            // prayer
            if (this.offensivePrayer === 'Piety') {
                effLvlA = Math.floor(1.20 * effLvlA);
                effLvlS = Math.floor(1.23 * effLvlS); 
            }
            else if (this.offensivePrayer === 'Chivalry') {
                effLvlA = Math.floor(1.15 * effLvlA);
                effLvlS = Math.floor(1.18 * effLvlS);
            };
            // player style is aggressive (forced)
            effLvlA += 8;
            effLvlS += 11;
            // boss style is controlled
            effLvlD += 9;
            // equipment bonuses (forced slash)
            let bonA = this.stats['Melee'].slashAttackBonus;
            let bonS = this.stats['Melee'].meleeStrengthBonus;
            // calculate max hit and attack roll
            let mar = effLvlA * (bonA + 64);
            let mh = Math.floor(effLvlS * (bonS + 64) / 640 + 0.5);
            // calculate max defence roll (forced slash)
            let mdr = effLvlD * (this.attackTarget.stats.slashDefenceBonus + 64);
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
        else if (this.attackStyle === 'Magic') {
            // effective levels
            let effLvlA = this.stats.lvlMagic;
            let effLvlD = this.attackTarget.stats.lvlMagic;
            let mh = 39; // usually depends, here it's forced
            // prayer
            if (this.offensivePrayer === 'Augury') {
                effLvlA = Math.floor(1.25 * effLvlA);
                mh = Math.floor(1.04 * mh);
            }
            else if (this.offensivePrayer === 'MysticVigour') {
                effLvlA = Math.floor(1.15 * effLvlA);
                mh = Math.floor(1.03 * mh);
            };
            // player style is accurate (forced)
            effLvlA += 11;
            // boss style is controlled
            effLvlD += 9;
            // equipment bonuses
            let bonA = this.stats['Magic'].magicAttackBonus;
            // calculate max attack roll
            let mar = effLvlA * (bonA + 64);
            // calculate max defence roll
            let mdr = effLvlD * (this.attackTarget.stats.magicDefenceBonus + 64);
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