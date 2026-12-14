import * as THREE from 'three';
import * as helpers from './helpers.js';
import { PickHelper } from './PickHelper.js';
import { CanvasHelper } from './CanvasHelper.js';
import { UIHelper } from './UIHelper.js';
import { ChatHelper } from './ChatHelper.js';
import { Player } from './Player.js';
import { Yama } from './Yama.js';
import { goToYamaOptions } from './main.js';


// to do:
// add the stall at the beginning
// add weapon switching
// make Yama turn toward you
// add sound effects
// double check all mechanics seem right (mark some tiles for wave skip testing)


export function simYama(modelMap, modelKey, imageMap, soundMap, options=null) {

    const GAME_PROPERTIES = {
        'tileSize': 5, // (a.u.)
        'width': 28, // (tiles)
        'height': 21, // (tiles)
        'windowWidth': 840, // (pixels)
        'windowHeight': 600, // (pixels)
        'tickLength': 0.6, // (s)
        'renderTiles': true,
        'renderPlayer': true,
        'renderBoss': true,
        'renderHitsplats': true,
        'renderOverheads': true,
        'minPitch': -Math.PI / 2,
        'maxPitch': 0.1,
        'minZoom': 100,
        'maxZoom': 2,
        'rotationFactor': 0.006,
        'zoomFactor': 0.02
    };
    const allTiles = helpers.tileRange([0, 0], [GAME_PROPERTIES.width - 1, GAME_PROPERTIES.height - 1]);
    const accessibleTiles = [
        ...helpers.tileRange([9, 0], [18, 0]),
        ...helpers.tileRange([8, 1], [21, 1]),
        ...helpers.tileRange([6, 2], [26, 2]),
        ...helpers.tileRange([1, 3], [27, 3]),
        ...helpers.tileRange([2, 4], [27, 4]),
        ...helpers.tileRange([1, 5], [26, 5]),
        ...helpers.tileRange([1, 6], [26, 6]),
        ...helpers.tileRange([1, 7], [26, 7]),
        ...helpers.tileRange([2, 8], [26, 8]),
        ...helpers.tileRange([2, 9], [26, 9]),
        ...helpers.tileRange([2, 10], [25, 10]),
        ...helpers.tileRange([1, 11], [25, 11]),
        ...helpers.tileRange([1, 12], [25, 12]),
        ...helpers.tileRange([1, 13], [25, 13]),
        ...helpers.tileRange([0, 14], [27, 14]),
        ...helpers.tileRange([2, 15], [26, 15]),
        ...helpers.tileRange([1, 16], [25, 16]),
        ...helpers.tileRange([1, 17], [24, 17]),
        ...helpers.tileRange([1, 18], [24, 18]),
        ...helpers.tileRange([4, 19], [23, 19]),
        ...helpers.tileRange([11, 20], [17, 20]),
    ];
    GAME_PROPERTIES.blockedTiles = helpers.tileSetDiff(allTiles, accessibleTiles);

    const playerStats = {
        'lvlHitpoints': options ? Number(options.hitpoints) : 99,
        'lvlPrayer': options ? Number(options.prayer) : 99,
        'Melee': {
            'attackCooldown': 4,
            'accuracy': options ? Number(options.meleeAccuracy) / 100 : 0.70,
            'minHit': 0,
            'maxHit': options ? Number(options.meleeMaxHit) : 42,
            'attackRange': 1,
            'prayerBonus': 0
        },
        'Ranged': {},
        'Magic' : {
            'attackCooldown': 5,
            'accuracy': options ? Number(options.magicAccuracy) / 100 : 0.65,
            'minHit': 0,
            'maxHit': options ? Number(options.magicMaxHit) : 65,
            'attackRange': 10,
            'prayerBonus': 0
        },
        'combatOverride': true,
        'Custom': {}
    };

    const DATA = {
        'game': {
            'tick': 0,
            'tickChange': false,
            'accumulation': 0,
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
                    'inv0': 'Magic',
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
    const groundMaterial = new THREE.MeshPhongMaterial({color: 0x800000});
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

    // for visual effect, darken or black out the blocked tiles
    for (let tile of GAME_PROPERTIES.blockedTiles) {
        const coords = helpers.tile2WorldCoord(tile, GAME_PROPERTIES);                  
        const tileGeometry = new THREE.PlaneGeometry(GAME_PROPERTIES.tileSize, GAME_PROPERTIES.tileSize);
        let color = 0xFFA500;
        const tileMaterial = new THREE.MeshPhongMaterial({color: new THREE.Color(color)});
        const tileMesh = new THREE.Mesh(tileGeometry, tileMaterial);
        tileMesh.position.set(coords.x, coords.y + 0.01, coords.z);
        tileMesh.rotation.x = -0.5 * Math.PI;
        scene.add(tileMesh);
    };

    // create the player object:
    const playerInitTile = [13, 2];
    const playerInitHeading = 'S';
    const playerInitStyle = 'Melee';
    const player = new Player(scene, GAME_PROPERTIES, DATA, chatHelper, modelMap, modelKey, soundMap, 
        playerInitTile, playerInitHeading, playerInitStyle, playerStats, options);
    DATA.player = player;
    canvasHelper.objectsWithOverheads.push(player);

    // setup camera relative to player
    const pivot = new THREE.Object3D();
    const yaw = new THREE.Object3D();
    const pitch = new THREE.Object3D();
    let yawDelta = 0;
    let pitchDelta = 0;
    camera.position.x = 0; // relative to the pivot
    camera.position.y = 1;
    camera.position.z = 50;
    pivot.position.x = player.hull.position.x; // the pivot point is the player hull
    pivot.position.y = player.hull.position.y;
    pivot.position.z = player.hull.position.z;
    yaw.rotation.y = Math.PI;
    pitch.rotation.x = -0.7;
    scene.add(pivot);
    pivot.add(yaw);
    yaw.add(pitch);
    pitch.add(camera);

    // create the boss object(s):
    const bossInitTile = [12, 12];
    const bossInitHeading = 'N';
    const boss = new Yama(scene, GAME_PROPERTIES, DATA, chatHelper, modelMap, modelKey, soundMap, 
        bossInitTile, bossInitHeading, {'lvlHitpoints': 2500}, options);
    boss.attackTarget = player;
    DATA.npcs.push(boss);
    DATA.boss = boss;

    // create the arena hazards
    

    // initialization
    let dt;
    let t0;
    let breakLoop = false;
    let destinationTileMesh = null;
    
    // click behavior
    const pickHelper = new PickHelper();

    function drawClickX(position, color='yellow', duration=GAME_PROPERTIES.tickLength) {
        canvasHelper.drawX(color, position, duration);
    };

    function drawDestinationTile(tile) {
        // remove existing destination tile
        if (destinationTileMesh) {
            scene.remove(destinationTileMesh);
        };
        // draw new one if it exists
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

    function updatePath(tile) {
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
                const tile = helpers.worldCoord2Tile(clickedCoord, GAME_PROPERTIES);
                if (!helpers.isValidTile(tile, GAME_PROPERTIES)) {return};
                // valid yellow click
                drawClickX({x: event.clientX, y: event.clientY});
                drawDestinationTile(tile);
                updatePath(tile);
                player.setAttackTarget(null);
            }
            else if (clickedNPC) {
                // valid red click
                drawClickX({x: event.clientX, y: event.clientY}, 'red');
                player.setAttackTarget(clickedNPC);
                if (player.path.length) {
                    drawDestinationTile(player.path[player.path.length - 1]);
                };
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
            DATA.game.accumulation = 0;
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

        // player- and boss-specific queued actions
        if (DATA.game.tickChange) {
            player.processQueuedActions();
            if (boss) {boss.processQueuedActions()};
        };

        // handle boss movement

        // handle boss attacks
        if (DATA.game.tickChange && boss && boss.state !== 'inactive') {
            boss.attack();
        };
        
        // animate bosses
        if (boss) {boss.animate()};     

        // handle player movement
        if (DATA.game.tickChange) {
            player.handlePreAttack();
            player.moveTrueTile();
        };

        // handle player attack
        if (DATA.game.tickChange) {
            player.attack();
        };

        // update environmental hazards
        if (boss.waves) boss.waves.update();
        if (boss.voidFlares) boss.voidFlares.update();
        if (boss.shadowCrash) boss.shadowCrash.update();
        
        // handle player model movement animations
        player.animateMovement(dt);
        // handle player projectile animations
        player.projectiles.update();
        
        // update camera from manual inputs
        yaw.rotation.y += yawDelta * dt;
        pitch.rotation.x = Math.min(Math.max(pitch.rotation.x + pitchDelta * dt, GAME_PROPERTIES.minPitch), GAME_PROPERTIES.maxPitch);
        // move camera target with player hull
        pivot.position.lerp(player.hull.position, 0.1);        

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
            goToYamaOptions();
        };

    };

    requestAnimationFrame(render);

};