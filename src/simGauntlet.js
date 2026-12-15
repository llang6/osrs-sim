import * as THREE from 'three';
import * as helpers from './helpers.js';
import { PickHelper } from './PickHelper.js';
import { CanvasHelper } from './CanvasHelper.js';
import { UIHelper } from './UIHelper.js';
import { ChatHelper } from './ChatHelper.js';
import { Player } from './Player.js';
import { GauntletTiles } from './GauntletTiles.js';
import { Hunllef } from './Hunllef.js';
import { goToGauntletOptions } from './main.js';

// BUGSs
// player death animation doesn't work, and on reload model is hunched

export function simGauntlet(modelMap, modelKey, imageMap, soundMap, options=null) {

    const GAME_PROPERTIES = {
        'tileSize': 5, // (a.u.)
        'width': 12, // (tiles)
        'height': 12, // (tiles)
        'windowWidth': 840, // (pixels)
        'windowHeight': 600, // (pixels)
        'tickLength': 0.6, // (s)
        'renderTiles': true,
        'renderPlayer': true,
        'renderBoss': true,
        'renderTornadoTile': true,
        'renderTornadoModel': true,
        'renderHitsplats': true,
        'renderOverheads': true,
        'minPitch': -Math.PI / 2,
        'maxPitch': 0.1,
        'minZoom': 100,
        'maxZoom': 2,
        'rotationFactor': 0.006,
        'zoomFactor': 0.02
    };
    GAME_PROPERTIES.blockedTiles = [];

    const playerInitTile = [11, 11];
    const playerInitHeading = 'N';

    const playerInitAttackStyle = options ? options.styles[0] : 'Melee'; 

    const playerStats = {
        'lvlHitpoints': options ? Number(options.hitpoints) : 99,
        'lvlPrayer': options ? Number(options.prayer) : 99,
        'lvlAttack': options ? Number(options.attack) : 99,
        'lvlStrength': options ? Number(options.strength) : 99,
        'lvlDefence': options ? Number(options.defence) : 99,
        'lvlRanged': options ? Number(options.ranged) : 99,
        'lvlMagic': options ? Number(options.magic) : 99,
        'Melee': {
            'attackCooldown': 4,
            'attackRange': 2,
            'stabAttackBonus': 182,
            'slashAttackBonus': 182,
            'crushAttackBonus': 34,
            'rangedAttackBonus': 16,
            'magicAttackBonus': 16,
            'stabDefenceBonus': 166,
            'slashDefenceBonus': 166,
            'crushDefenceBonus': 166,
            'rangedDefenceBonus': 166,
            'magicDefenceBonus': 166,
            'meleeStrengthBonus': 138,
            'rangedStrengthBonus': 0,
            'magicStrengthBonus': 0,
            'prayerBonus': 9
        },
        'Ranged': {
            'attackCooldown': 4,
            'attackRange': 10,
            'stabAttackBonus': 16,
            'slashAttackBonus': 16,
            'crushAttackBonus': 6,
            'rangedAttackBonus': 188,
            'magicAttackBonus': 16,
            'stabDefenceBonus': 166,
            'slashDefenceBonus': 166,
            'crushDefenceBonus': 166,
            'rangedDefenceBonus': 166,
            'magicDefenceBonus': 166,
            'meleeStrengthBonus': 0,
            'rangedStrengthBonus': 138,
            'magicStrengthBonus': 0,
            'prayerBonus': 9
        },
        'Magic': {
            'attackCooldown': 4,
            'attackRange': 10,
            'stabAttackBonus': 16,
            'slashAttackBonus': 16,
            'crushAttackBonus': 6,
            'rangedAttackBonus': 16,
            'magicAttackBonus': 200,
            'stabDefenceBonus': 166,
            'slashDefenceBonus': 166,
            'crushDefenceBonus': 166,
            'rangedDefenceBonus': 166,
            'magicDefenceBonus': 166,
            'meleeStrengthBonus': 0,
            'rangedStrengthBonus': 0,
            'magicStrengthBonus': 0,
            'prayerBonus': 9
        }
    };

    const bossInitTile = helpers.getRandomTile(5, GAME_PROPERTIES, playerInitTile); // [0, 4] random but not on player
    const bossInitHeading = 'S';
    const bossInitProtectionPrayer = ['Melee', 'Ranged', 'Magic'].filter(p => p !== playerInitAttackStyle)[Math.floor(2 * Math.random())];
    const bossStats = {
        'lvlHitpoints': 1000,
        'lvlAttack': 240,
        'lvlStrength': 240,
        'lvlDefence': 240,
        'lvlRanged': 240,
        'lvlMagic': 240,
        'meleeAttackBonus': 90,
        'rangedAttackBonus': 90,
        'magicAttackBonus': 90,
        'stabDefenceBonus': 20,
        'slashDefenceBonus': 20,
        'crushDefenceBonus': 20,
        'rangedStandardDefenceBonus': 20,
        'rangedHeavyDefenceBonus': 20,
        'rangedLightDefenceBonus': 20,
        'magicDefenceBonus': 20,
        'meleeStrengthBonus': 112,
        'rangedStrengthBonus': 112,
        'magicStrengthBonus': 112,
        'attackRange': 6,
        'attackCooldown': 5,
    };

    const DATA = {
        'game': {
            'tick': 0,
            'tickChange': false,
            'accumulation': 0,
            'tempObjects': [],
            'UI' : {
                'window': 'uiInventory',
                'prayerMapping': {
                    'prayer16': 'protectMagic',
                    'prayer17': 'protectRanged',
                    'prayer18': 'protectMelee',
                    'prayer19': 'Deadeye',
                    'prayer20': 'MysticVigour',
                    'prayer25': 'Chivalry',
                    'prayer26': 'Piety',
                    'prayer27': 'Rigour',
                    'prayer28': 'Augury'
                },
                'inventoryMapping': {
                    'inv0': options ? options.styles[1] : 'Ranged',
                    'inv4': 'food',
                    'inv8': 'potion'
                }
            }
        },
        'tracking': {
            'foodCount': 0,
            'drinkCount': 0,
        },
        'requests': {
            'protectionPrayer': null,
            'offensivePrayer': null,
            'queue': []
        },
        'player': null,
        'boss': null,
        'npcs': []
    };

    // create renderer
	const canvas = document.querySelector('#c');
	const renderer = new THREE.WebGLRenderer({antialias: true, canvas: canvas});
	renderer.setClearColor(0xAAAAAA);
	renderer.shadowMap.enabled = true;
    renderer.setSize(GAME_PROPERTIES.windowWidth, GAME_PROPERTIES.windowHeight);
    
    // UI
    const UI = document.getElementById('UI');
    const uiHelper = new UIHelper(UI, imageMap, DATA);

    // chat
    const chat = document.getElementById('chat');
    const chatHelper = new ChatHelper(chat, 'Welcome.');

    // create scene
	const scene = new THREE.Scene();
    scene.background = new THREE.Color('black');

    // camera
	const camera = helpers.makeCamera(75, GAME_PROPERTIES.windowWidth / GAME_PROPERTIES.windowHeight);

    // overlay canvas
    const canvas2 = document.querySelector('#c2');
    const canvasHelper = new CanvasHelper(canvas2, camera, scene, imageMap, GAME_PROPERTIES, DATA);

    // lights
	{
		const light = new THREE.DirectionalLight(0xffffff, 3);
		light.position.set(0, 20, 0);
		scene.add(light);
		light.castShadow = true;
		light.shadow.mapSize.width = 2048;
		light.shadow.mapSize.height = 2048;

		const d = 50;
		light.shadow.camera.left = - d;
		light.shadow.camera.right = d;
		light.shadow.camera.top = d;
		light.shadow.camera.bottom = - d;
		light.shadow.camera.near = 1;
		light.shadow.camera.far = 50;
		light.shadow.bias = 0.001;
	}

	{
		const light = new THREE.DirectionalLight(0xffffff, 3);
		light.position.set(1, 2, 4);
		scene.add(light);
	}

    // create the ground
	const groundGeometry = new THREE.PlaneGeometry(
        GAME_PROPERTIES.tileSize * GAME_PROPERTIES.width, GAME_PROPERTIES.tileSize * GAME_PROPERTIES.height
    );
	const groundMaterial = new THREE.MeshPhongMaterial({color: 0xCC8866});
	const groundMesh = new THREE.Mesh(groundGeometry, groundMaterial);
	groundMesh.rotation.x = -0.5 * Math.PI;
	groundMesh.receiveShadow = true;
    groundMesh.name = 'ground';
	scene.add(groundMesh);

    // create a grid overlay on the ground (done manually to handle rectangular maps)
    for (let i = 0; i <= GAME_PROPERTIES.width; i++) {
        const material = new THREE.LineBasicMaterial({color: 0x000000});
        const x = -GAME_PROPERTIES.tileSize * GAME_PROPERTIES.width / 2 + GAME_PROPERTIES.tileSize * i;
        const y = GAME_PROPERTIES.tileSize * GAME_PROPERTIES.height / 2;
        const points = [new THREE.Vector3(x, 0, -y), new THREE.Vector3(x, 0, y)];
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const line = new THREE.Line(geometry, material);
        scene.add(line);
    };
    for (let i = 0; i <= GAME_PROPERTIES.height; i++) {
        const material = new THREE.LineBasicMaterial({color: 0x000000});
        const y = -GAME_PROPERTIES.tileSize * GAME_PROPERTIES.height / 2 + GAME_PROPERTIES.tileSize * i;
        const x = GAME_PROPERTIES.tileSize * GAME_PROPERTIES.width / 2;
        const points = [new THREE.Vector3(-x, 0, y), new THREE.Vector3(x, 0, y)];
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const line = new THREE.Line(geometry, material);
        scene.add(line);
    };

    // create the player object:
    const player = new Player(scene, GAME_PROPERTIES, DATA, chatHelper, modelMap, modelKey, soundMap, 
        playerInitTile, playerInitHeading, playerInitAttackStyle, playerStats, options);
    DATA.player = player;
    player.setProtectionPrayer('Ranged');
    DATA.requests.protectionPrayer = 'Ranged';
    canvasHelper.objectsWithOverheads.push(player);

    // setup camera relative to player
    const pivot = new THREE.Object3D();
    const yaw = new THREE.Object3D();
    const pitch = new THREE.Object3D();
    let yawDelta = 0;
    let pitchDelta = 0;
    camera.position.x = 0; // relative to the pivot
	camera.position.y = 1;
	camera.position.z = 30;
    pivot.position.x = player.hull.position.x; // the pivot point is the player hull
    pivot.position.y = player.hull.position.y;
    pivot.position.z = player.hull.position.z;
    yaw.rotation.y = 0;
    pitch.rotation.x = -0.7;
    scene.add(pivot);
    pivot.add(yaw);
    yaw.add(pitch);
    pitch.add(camera);

    // const cameraTarget = new THREE.Vector3(0.5, 0, -0.5);
    // cameraTarget.add(player.hull.position);

    // camera.position.x = player.cameraTarget.position.x;
	// camera.position.y = player.cameraTarget.position.y + 10;
	// camera.position.z = player.cameraTarget.position.z + 20;
    // controls.target.copy(player.cameraTarget.position);

    // create the boss object:
    const boss = new Hunllef(scene, GAME_PROPERTIES, DATA, chatHelper, modelMap, modelKey, soundMap, 
        bossInitTile, bossInitHeading, bossStats, options);
    DATA.boss = boss;
    DATA.npcs.push(boss);
    boss.setProtectionPrayer(bossInitProtectionPrayer);
    boss.setAttackTarget(player);
    canvasHelper.objectsWithOverheads.push(boss);

    // create the arena hazards
    const damageTiles = new GauntletTiles(scene, GAME_PROPERTIES, DATA);

    // initialization
    let dt;
    let t0;
    let breakLoop = false;
    let destinationTileMesh = null;
    
    // click behavior
    const pickHelper = new PickHelper();

    function drawClickX(position, color='yellow', duration=0.6) {
        canvasHelper.drawX(color, position, duration);
    };

    function drawDestinationTile(tile) {
        // draw the destination tile
        if (destinationTileMesh) {
            scene.remove(destinationTileMesh);
        };
        
        if (tile) {
            const tileGeometry = new THREE.BoxGeometry(GAME_PROPERTIES.tileSize, GAME_PROPERTIES.tileSize, 0.001);
            const tileEdges = new THREE.EdgesGeometry(tileGeometry);
            const tileLineMaterial = new THREE.LineBasicMaterial({color: 0x000000});
            destinationTileMesh = new THREE.LineSegments(tileEdges, tileLineMaterial);
            const { x, y, z } = helpers.tile2WorldCoord(tile, GAME_PROPERTIES);
            destinationTileMesh.rotation.x = -0.5 * Math.PI;
            destinationTileMesh.position.set(x, y + 0.1, z);
            scene.add(destinationTileMesh);
        };
    };

    function drawClickTileFromCoord(clickedCoord) {
        if (!clickedCoord) return;

        const tile = helpers.worldCoord2Tile(clickedCoord, GAME_PROPERTIES);

        drawDestinationTile(tile);
    };

    function updatePath(clickedCoord) {
        if (!clickedCoord) return;

        const tile = helpers.worldCoord2Tile(clickedCoord, GAME_PROPERTIES);
        const { pathToTarget } = helpers.calculatePath(player.tilePosition, [tile], GAME_PROPERTIES);
        player.setPath(pathToTarget);
    };

    function getCanvasRelativePosition(event) {
        const rect = canvas.getBoundingClientRect();
        return {
            x: (event.clientX - rect.left) * canvas.width  / rect.width,
            y: (event.clientY - rect.top ) * canvas.height / rect.height,
        };
    };

    function setPickPosition(event) {
        // callback that runs pathfinding algorithm upon click
        if (event.which === 1) {
            // left click only
            const pos = getCanvasRelativePosition(event);
            const pickPosition = {
                x: (pos.x / canvas.width ) *  2 - 1,
                y: (pos.y / canvas.height) * -2 + 1
            };
            const { clickedNPC, clickedCoord } = pickHelper.pick(pickPosition, scene, DATA, camera);
            if (clickedCoord && (!clickedNPC || event.shiftKey)) {
                drawClickX({x: event.clientX, y: event.clientY});
                drawClickTileFromCoord(clickedCoord);
                updatePath(clickedCoord);
                player.setAttackTarget(null);
            }
            else if (clickedNPC) {
                drawClickX({x: event.clientX, y: event.clientY}, 'red');
                player.setAttackTarget(clickedNPC);
                if (player.path.length) {
                    drawDestinationTile(player.path[player.path.length - 1]);
                };
                // also re-send signal on next tick so that eating doesn't cancel aggro unless done after clicking npc?
                // tbh might only need to be sent on next tick
                DATA.requests.queue.push({
                    'fun': () => {
                        player.setAttackTarget(clickedNPC);
                        if (player.path.length) {
                            drawDestinationTile(player.path[player.path.length - 1]);
                        };
                    },
                    'timer': 1
                });
            };
        };
    };

    function handleUIMousedown(event) {
        const coord = {x: event.clientX - canvas.width, y: event.clientY};
        const key = uiHelper.findClicked(coord);
        if (key) {
            if (key === 'inv') {
                // switch to inventory
                DATA.game.UI.window = 'uiInventory';
            }
            else if (key === 'prayer') {
                // switch to prayer book
                DATA.game.UI.window = 'uiPrayer';
            }
            else if (key === 'run') {
                DATA.requests.queue.push({
                    'fun': () => {
                        player.toggleRun();
                    },
                    'timer': 1
                });
            }
            else if (DATA.game.UI.window === 'uiPrayer') {
                // prayer UI functionality
                if (key && (player.prayerPoints === 0)) {
                    soundMap['prayerDenied'].time = 0;
                    soundMap['prayerDenied'].play();
                    chatHelper.addMessage('You need to recharge your Prayer at an altar.')
                }
                else {
                    if (DATA.game.UI.prayerMapping[key] === 'protectMagic') {
                        // toggle protect from magic request
                        DATA.requests.protectionPrayer = (DATA.requests.protectionPrayer === 'Magic') ? null : 'Magic';
                    }
                    else if (DATA.game.UI.prayerMapping[key] === 'protectRanged') {
                        // toggle protect from ranged request
                        DATA.requests.protectionPrayer = (DATA.requests.protectionPrayer === 'Ranged') ? null : 'Ranged';
                    }
                    else if (DATA.game.UI.prayerMapping[key] === 'protectMelee') {
                        // toggle protect from melee request
                        DATA.requests.protectionPrayer = (DATA.requests.protectionPrayer === 'Melee') ? null : 'Melee';
                    }
                    else if (DATA.game.UI.prayerMapping[key] === 'Deadeye') {
                        // toggle deadeye request
                        DATA.requests.offensivePrayer = (DATA.requests.offensivePrayer === 'Deadeye') ? null : 'Deadeye';
                    }
                    else if (DATA.game.UI.prayerMapping[key] === 'Rigour') {
                        // toggle rigour request
                        DATA.requests.offensivePrayer = (DATA.requests.offensivePrayer === 'Rigour') ? null : 'Rigour';
                    }
                    else if (DATA.game.UI.prayerMapping[key] === 'MysticVigour') {
                        // toggle mystic vigour request
                        DATA.requests.offensivePrayer = (DATA.requests.offensivePrayer === 'MysticVigour') ? null : 'MysticVigour';
                    }
                    else if (DATA.game.UI.prayerMapping[key] === 'Augury') {
                        // toggle augury request
                        DATA.requests.offensivePrayer = (DATA.requests.offensivePrayer === 'Augury') ? null : 'Augury';
                    }
                    else if (DATA.game.UI.prayerMapping[key] === 'Chivalry') {
                        // toggle chivalry request
                        DATA.requests.offensivePrayer = (DATA.requests.offensivePrayer === 'Chivalry') ? null : 'Chivalry';
                    }
                    else if (DATA.game.UI.prayerMapping[key] === 'Piety') {
                        // toggle piety request
                        DATA.requests.offensivePrayer = (DATA.requests.offensivePrayer === 'Piety') ? null : 'Piety';
                    };
                };
            }; 
        };
    };

    function handleUIClick(event) {
        const coord = {x: event.clientX - canvas.width, y: event.clientY};
        const key = uiHelper.findClicked(coord);
        if (key) {
            if (DATA.game.UI.window === 'uiInventory') {
                // inventory UI functionality
                if (['Melee', 'Ranged', 'Magic'].some(el => el === DATA.game.UI.inventoryMapping[key])) {
                    const oldStyle = player.attackStyle;
                    const newStyle = DATA.game.UI.inventoryMapping[key];
                    DATA.requests.queue.push({
                        'fun': () => {
                            DATA.game.UI.inventoryMapping[key] = oldStyle;
                            player.changeAttackStyle(newStyle);
                        },
                        'timer': 1
                    });
                }
                else if (DATA.game.UI.inventoryMapping[key] === 'food') {
                    DATA.requests.queue.push({
                        'fun': () => {
                            player.eatFood();
                        },
                        'timer': 1
                    });
                }
                else if (DATA.game.UI.inventoryMapping[key] === 'potion') {
                    DATA.requests.queue.push({
                        'fun': () => {
                            player.drinkPotion();
                        },
                        'timer': 1
                    });
                };
            };
        };
    };

    window.addEventListener('mousedown', setPickPosition);
    window.addEventListener('mousedown', handleUIMousedown);
    window.addEventListener('click', handleUIClick);
    window.addEventListener('keydown', (e) => {
        if (e.code === 'KeyR' && e.shiftKey) {
            breakLoop = true;
        };
        if (e.code === 'Digit1') {
            DATA.game.UI.window = 'uiInventory';
        };
        if (e.code === 'Digit2') {
            DATA.game.UI.window = 'uiPrayer';
        };
        if (e.code === 'ArrowLeft') {
            yawDelta = -2;
        };
        if (e.code === 'ArrowRight') {
            yawDelta = 2;
        };
        if (e.code === 'ArrowUp') {
            pitchDelta = -1;
        };
        if (e.code === 'ArrowDown') {
            pitchDelta = 1;
        };
    });
    window.addEventListener('keyup', (e) => {
        if (e.code === 'ArrowLeft') {
            yawDelta = 0;
        };
        if (e.code === 'ArrowRight') {
            yawDelta = 0;
        };
        if (e.code === 'ArrowUp') {
            pitchDelta = 0;
        };
        if (e.code === 'ArrowDown') {
            pitchDelta = 0;
        };
    });
    window.addEventListener('mousemove', (e) => {
        if (!e.buttons || e.buttons !== 4) {return};
        yaw.rotation.y -= e.movementX * GAME_PROPERTIES.rotationFactor;
        const v = pitch.rotation.x - e.movementY * GAME_PROPERTIES.rotationFactor;
        if (v > GAME_PROPERTIES.minPitch && v < GAME_PROPERTIES.maxPitch) {
            pitch.rotation.x = v;
        };
    });
    window.addEventListener('wheel', (e) => {
        e.preventDefault();
        const v = camera.position.z + e.deltaY * GAME_PROPERTIES.zoomFactor;
        if (v >= GAME_PROPERTIES.maxZoom && v <= GAME_PROPERTIES.minZoom) {
           camera.position.z = v;
        };
    }, {passive: false});

    // action
	function render(time) {

        // update time
        time *= 0.001; // convert to seconds
        dt = t0 ? time - t0 : 0; 
        t0 = time;
        
        DATA.game.tickChange = false;
        DATA.game.accumulation += dt;
        if (DATA.game.accumulation >= GAME_PROPERTIES.tickLength) {
            DATA.game.tickChange = true;
            DATA.game.tick ++;
            // keep the leftover time so ticks don't drift long (was: accumulation = 0)
            DATA.game.accumulation -= GAME_PROPERTIES.tickLength;
            // after a long stall (tab hidden, debugger), don't try to catch up
            if (DATA.game.accumulation > GAME_PROPERTIES.tickLength) {
                DATA.game.accumulation = 0;
            };
        };

        // handle prayer
        if (DATA.game.tickChange) {
            player.setProtectionPrayer(DATA.requests.protectionPrayer);
            player.setOffensivePrayer(DATA.requests.offensivePrayer);
            player.drainPrayer();
        };

        // handle food and potion timers
        if (DATA.game.tickChange) {
            player.decrementTimers();
        };

        // update the queue
        if (DATA.game.tickChange) {
            const newQueue = [];
            DATA.requests.queue.forEach((req) => {
                req.timer --;
                if (req.timer === 0) {
                    req.fun();
                }
                else {
                    newQueue.push(req);
                };
            });
            DATA.requests.queue = newQueue;
        };

        // player- and boss-specific queued actions (currently only used for death)
        if (DATA.game.tickChange) {
            player.processQueuedActions();
            boss.processQueuedActions();
        };

        // ---- NPC turn: boss moves, then attacks, seeing where the player
        // ---- stood at the end of the previous tick
        if (DATA.game.tickChange) {
            boss.attack();
        };

        // ---- player turn: pathing, movement, attack (sees the boss's new position)
        // handle pre-attack player movement
        if (DATA.game.tickChange) {
            player.handlePreAttack();
        };
        
		// handle player movement 
        if (DATA.game.tickChange) {
            player.moveTrueTile();
        };
        
        // handle player model movement animations
        player.animateMovement(dt);
        
        // update camera from manual inputs
        yaw.rotation.y += yawDelta * dt;
        pitch.rotation.x = Math.min(Math.max(pitch.rotation.x + pitchDelta * dt, GAME_PROPERTIES.minPitch), GAME_PROPERTIES.maxPitch);
        // move camera target with player hull
        pivot.position.lerp(player.hull.position, 0.1);

        // handle player attack
        if (DATA.game.tickChange) {
            player.attack();
        };

        boss.animateMovement();

        boss.projectiles.update();
        player.projectiles.update();
        // tornadoes and floor still run after the player moves, as before.
        // Tornadoes are NPCs in the real game, so they may belong in the NPC turn
        // above; test in-game before moving them.
        boss.tornados.update();
        damageTiles.update();

        // natural recovery
        if (DATA.game.tickChange) {
            player.recoverRun();
            player.recoverHitpoints();
        };

        // update 2d overlays
        canvasHelper.update();
        uiHelper.update();

        // draw the destination tile
        if (DATA.game.tickChange) {
            drawDestinationTile(player.path.length ? player.path[player.path.length - 1] : null);
        };       

        // render loop
		renderer.render(scene, camera);

		if (!breakLoop) {
            requestAnimationFrame(render)
        }
        else {
            goToGauntletOptions();
        };

	};

	requestAnimationFrame(render);

};