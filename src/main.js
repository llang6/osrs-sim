// to run:
// npx vite

// to deploy update:
// 

// Bugs / To-Do:
//
// no right-click options
// no upper left option preview or tooltip
//
// hunllef's prayer disable stops you from attacking -- normal?
//
// warden opening has major lag
// warden has no death animation or sound
//
// yama has no death animation
// walls continue after yama dies

import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { AnimationHelper } from './AnimationHelper.js';
import { simGauntlet } from './simGauntlet.js';
import { simWardens } from './simWardens.js';
import { simYama } from './simYama.js';

const modelKey = {
    'Lad': {
        'human_ready_alt': 'idle',
        'human_walk_f': 'walk',
        'human_walk_l': 'strafeLeft',
        'human_walk_r': 'strafeRight',
        'league_5_khopesh_run_f': 'run',
        'human_axe_hack': 'attackMelee',
        'human_throw': 'attackThrown',
        'human_blunt_block': 'damage',
        'human_eat': 'eat',
        'human_death': 'death'
    },
    'Warrior': {
        'human_ready': 'idle',
        'human_death': 'death',
        'human_throw': 'throw',
        'human_blown_end_getup_priority': 'knockback',
        'human_troll_flyback_merge': 'knockback_alt',
        'human_dhsword_block': 'damage',
        'human_sword_block': 'damage_alt',
        'human_shield_defence': 'damage_alt_2',
        'human_walk_f': 'walk',
        'human_running': 'run',
        'human_walk_l': 'strafeLeft',
        'human_walk_r': 'strafeRight',
        'human_sword_slash': 'attackMeleeSlash',
        'human_axe_hack': 'attackMeleeSlash_alt',
        'human_sword_stab': 'attackMeleeStab',
        'human_eat': 'eat'
    },
    'Ranger': {
        'human_ready': 'idle',
        'human_death': 'death',
        'human_throw': 'throw',
        'human_blown_end_getup_priority': 'knockback',
        'human_troll_flyback_merge': 'knockback_alt',
        'human_blunt_block': 'damage',
        'human_walk_f': 'walk',
        'human_running': 'run',
        'human_walk_l': 'strafeLeft',
        'human_walk_r': 'strafeRight',
        'human_bow': 'attackRanged',
        'human_eat': 'eat'
    },
    'Mage': {
        'human_ready': 'idle',
        'human_death': 'death',
        'human_throw': 'throw',
        'human_blown_end_getup_priority': 'knockback',
        'human_troll_flyback_merge': 'knockback_alt',
        'human_staff_block': 'damage',
        'human_walk_f': 'walk',
        'human_running': 'run',
        'human_walk_l': 'strafeLeft',
        'human_walk_r': 'strafeRight',
        'human_castwave_staff': 'attackMagic',
        'zaros_vertical_casting': 'attackMagic_alt',
        'human_eat': 'eat'
    },
    'Warden': {
        'npc_wardens_enraging01': 'idle',
        'npc_wardens_enraged01': 'attack'
    },
    'Zebak': {
        'npc_zebak01_idle': 'idle',
        'npc_zebak01_attack_ranged_enraged': 'attack'
    },
    'BaBa': {
        'npc_mandrill_idle': 'idle',
        'npc_baba_attack_melee': 'attack'
    },
    'Yami': {
        'npc_yama01_idle01': 'idle',
        'npc_yama01_walk01': 'walk',
        'npc_yama01_magic01': 'attackSnap',
        'npc_yama01_melee01': 'attackMelee',
        'npc_yama01_stomp01': 'attackStomp' 
    },
    'Hunllef': {
        'hunllef_ready': 'idle',
        'hunllef_walk': 'walk',
        'hunllef_attack_ranged': 'attackProjectile',
        'hunllef_attack_melee': 'attackStomp',
        'hunllef_attack_special': 'attackSpecial',
        'hunllef_attack_transition_ranged': 'changeToRanged',
        'hunllef_attack_transition_magic': 'changeToMagic',
        'hunllef_death_part_a': 'death'
    },
    'vfxShadowWarning': {
        'tempoross_lightning_cloud_shadow': 'idle'
    },
    'vfxLightning': {
        'hallowed_statue_lightning_end_strike': 'idle'
    },
    'vfxCloud': {
        'vfx_colosseum_explosion01': 'idle'
    },
    'vfxMagicProjectile': {
        'vfx_leviathan_01_projectile_spotanim_ranged_01': 'idle'
    },
    'vfxMagicProjectileImpact': {
        'vfx_leviathan_01_projectile_impact_01': 'idle'
    },
    'vfxRangedProjectile' : {
        'vfx_leviathan_01_projectile_spotanim_ranged_01': 'idle'
    },
    'vfxRangedProjectileImpact' : {
        'vfx_leviathan_01_projectile_impact_01': 'idle'
    },
    'vfxMeleeProjectile': {
        'vfx_leviathan_01_projectile_spotanim_ranged_01': 'idle'
    },
    'vfxMeleeProjectileImpact': {
        'vfx_leviathan_01_projectile_impact_01': 'idle'
    },
    'vfxHunllefMagicTravel': {
        'hunllef_projectile_magic': 'idle'
    },
    'vfxHunllefMagicImpact': {
        'wave_impact': 'idle'
    },
    'vfxHunllefPrayerTravel': {
        'ds2_vorkath_fireball': 'idle'
    },
    'vfxHunllefPrayerImpact': {
        'wave_impact': 'idle'
    },
    'vfxHunllefRangedTravel': {
        'hunllef_projectile_ranged': 'idle'
    },
    'vfxTornado': {
        'hunllef_tornado_proj_short': 'idle'
    },
    'vfxArrowTravel': {
        'dark_lord_attack_ranged_single': 'idle'
    },
    'vfxFirewaveTravel': {
        'wave_travel': 'idle'
    },
    'vfxFirewaveImpact': {
        'wave_impact': 'idle'
    },
    'vfxZebakProjectileMagicInitial': {
        'projectile_zebak_pitcher01_enraged': 'idle'
    },
    'vfxZebakProjectileMagicBreak': {
        'spotanim_zebak_magic01': 'idle'
    },
    'vfxZebakProjectileMagic': {
        'zuk_proj': 'idle'
    },
    'vfxZebakProjectileRangedInitial': {
        'projectile_zebak_ranged01': 'idle'
    },
    'vfxZebakProjectileRangedBreak': {
        'spotanim_zebak_ranged01': 'idle'
    },
    'vfxZebakProjectileRanged': {
        'zuk_proj': 'idle'
    },
    'vfxFallingRock': {
        'ga_beast_rock_fall_fastest': 'idle'
    },
    'YamaThrone': {
        'npc_yama_noncombat_idle01': 'idle'
    },
    'VoidFlare': {
        'npc_voidflare_idle': 'idle'
    },
    'vfxShadowWall': {
        'vfx_shadow_wall01': 'idle'
    },
    'vfxShadowCrash': {
        'vfx_player_yama_falling_rock_impact01': 'idle'
    },
    'vfxYamaRangedWarning': {
        'vfx_player_yama_magic_shadow_impact01': 'idle'
    },
    'vfxYamaMagicWarning': {
        'vfx_player_yama_magic_fire_impact01': 'idle'
    }
};


let imageMap = {};
let soundMap = {};
let modelMap = {};


async function loadAssets() {
    const imageNames = [
        'yellowX',
        'redX',
        'redHitsplat',
        'blueHitsplat',
        'purpleHitsplat',
        'protectFromMagic',
        'protectFromRanged',
        'protectFromMelee',
        'uiPrayer',
        'uiInventory',
        'paddlefish',
        'egniol',
        'crystalHalberd',
        'crystalBow',
        'crystalStaff',
        'walk',
        'run'
    ];

    const soundNames = [
        'eat',
        'drink',
        'enemyDamage',
        'playerDamageBlock',
        'playerDamage1',
        'playerDamage2',
        'playerDamage3',
        'playerDamage4',
        'lightning',
        'projectileShoot',
        'projectileImpact',
        'magic_cast',
        'magic_impact',
        'slash',
        'burn',
        'hunllefChange',
        'hunllefMagic',
        'hunllefRanged',
        'hunllefPrayer',
        'hunllefStomp',
        'hunllefTornado',
        'hunllefHurt',
        'hunllefDeath',
        'playerShoot',
        'prayerDepleted',
        'prayerDenied',
        'baba_boulder_fall',
        'baba_boulder_crash',
        'warden_lightning_strike',
        'warden_take_damage',
        'warden_charging',
        'warden_hiss_1',
        'yama_magic_auto_warning',
        'yama_magic_auto_hit',
        'yama_ranged_auto_warning',
        'yama_ranged_auto_hit',
        'yama_melee',
        'yama_snap',
        'yama_wave',
        'yama_void_flare_spawn',
        'yama_void_flare_explode',
        'yama_shadow_crash_explode',
        'yama_shadow_crash_explode_2'
    ];

    try {
        const imagePromises = imageNames.map(name => loadImageAsset(`/assets/images/${name}.png`));
        const loadedImages = await Promise.all(imagePromises);
        console.log('All image assets loaded successfully.');
        for (let i = 0; i < imageNames.length; i++) {
            imageMap[`${imageNames[i]}`] = loadedImages[i];
        };
    } catch (error) {
        console.error('Error loading image assets:', error);
    };

    try {
        const soundPromises = soundNames.map(name => loadSoundAsset(`/assets/sounds/${name}.wav`));
        const loadedSounds = await Promise.all(soundPromises);
        console.log('All sound assets loaded successfully.');
        for (let i = 0; i < soundNames.length; i++) {
            soundMap[`${soundNames[i]}`] = loadedSounds[i];
        };
    } catch (error) {
        console.error('Error loading sound assets:', error);
    };

    function loadImageAsset(url) {
        return new Promise((resolve, reject) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
            img.src = url;
        });
    };

    function loadSoundAsset(url) {
        return new Promise((resolve, reject) => {
            const audio = new Audio(url);
            audio.addEventListener('canplaythrough', () => {resolve(audio)});
            audio.addEventListener('error', () => {reject(new Error(`Failed to load sound: ${url}`))});
        });
    };
};


async function loadModels() {
    const loader = new GLTFLoader();
    const modelNames = Object.keys(modelKey);
    const modelPromises = modelNames.map(name => loader.loadAsync(`/models/${name}.gltf`));
    const gltfs = await Promise.all(modelPromises);
    console.log('All models loaded successfully.');

    for (let i = 0; i < modelNames.length; i++) {
        const name = modelNames[i];
        const gltfModel = gltfs[i].scene;
        const gltfAnimations = gltfs[i].animations;
        const mixer = new THREE.AnimationMixer(gltfModel);
        const animationsMap = new Map();
        console.log(`Extracting ${name} animations...`);
        let idleAnimation = false;
        gltfAnimations.forEach((a) => {
            console.log('    Animation found:', a.name, 'duration =', a.duration);
            try {
                const nickname = modelKey[name][a.name];
                animationsMap.set(nickname, mixer.clipAction(a));
                if (nickname === 'idle') {
                    idleAnimation = true;
                };
            } catch (error) {
                animationsMap.set(a.name, mixer.clipAction(a));
            };
        });
        const animationHelper = new AnimationHelper(gltfModel, mixer, animationsMap, idleAnimation ? 'idle' : null);
        modelMap[name] = {
            'gltf': gltfs[i],
            'model': gltfModel,
            'animations': gltfAnimations,
            'animationHelper': animationHelper
        };
    };
};


function welcome() {
    // hide loading screen
    const loadScreen = document.getElementById('loading-screen');
    loadScreen.style.visibility = 'hidden';

    // show welcome screen
    const welcomeScreen = document.getElementById('welcome-screen');
    welcomeScreen.style.pointerEvents = 'all';
    welcomeScreen.style.visibility = 'visible';

    // hide options screens
    const gauntletOptionsScreen = document.getElementById('gauntlet-options-screen');
    gauntletOptionsScreen.style.pointerEvents = 'none';
    gauntletOptionsScreen.style.visibility = 'hidden';
    const wardensOptionsScreen = document.getElementById('wardens-options-screen');
    wardensOptionsScreen.style.pointerEvents = 'none';
    wardensOptionsScreen.style.visibility = 'hidden';
    const yamaOptionsScreen = document.getElementById('yama-options-screen');
    yamaOptionsScreen.style.pointerEvents = 'none';
    yamaOptionsScreen.style.visibility = 'hidden';

    // hide game elements
    const canvas = document.getElementById('c');
    canvas.style.pointerEvents = 'none';
    canvas.style.visibility = 'hidden';
    const canvas2 = document.getElementById('c2');
    canvas2.style.visibility = 'hidden';
    const UI = document.getElementById('UI');
    UI.style.pointerEvents = 'none';
    UI.style.visibility = 'hidden';
    const chat = document.getElementById('chat');
    chat.style.visibility = 'hidden';
};


export function goToGauntletOptions() {
    // hide loading screen
    const loadScreen = document.getElementById('loading-screen');
    loadScreen.style.visibility = 'hidden';

    // hide welcome screen
    const welcomeScreen = document.getElementById('welcome-screen');
    welcomeScreen.style.pointerEvents = 'none';
    welcomeScreen.style.visibility = 'hidden';

    // show options screen
    const gauntletOptionsScreen = document.getElementById('gauntlet-options-screen');
    gauntletOptionsScreen.style.pointerEvents = 'all';
    gauntletOptionsScreen.style.visibility = 'visible';

    // hide game elements
    const canvas = document.getElementById('c');
    canvas.style.pointerEvents = 'none';
    canvas.style.visibility = 'hidden';
    const canvas2 = document.getElementById('c2');
    canvas2.style.visibility = 'hidden';
    const UI = document.getElementById('UI');
    UI.style.pointerEvents = 'none';
    UI.style.visibility = 'hidden';
    const chat = document.getElementById('chat');
    chat.style.visibility = 'hidden';
};


export function goToWardensOptions() {
    // hide loading screen
    const loadScreen = document.getElementById('loading-screen');
    loadScreen.style.visibility = 'hidden';

    // hide welcome screen
    const welcomeScreen = document.getElementById('welcome-screen');
    welcomeScreen.style.pointerEvents = 'none';
    welcomeScreen.style.visibility = 'hidden';

    // show options screen
    const wardensOptionsScreen = document.getElementById('wardens-options-screen');
    wardensOptionsScreen.style.pointerEvents = 'all';
    wardensOptionsScreen.style.visibility = 'visible';

    // hide game elements
    const canvas = document.getElementById('c');
    canvas.style.pointerEvents = 'none';
    canvas.style.visibility = 'hidden';
    const canvas2 = document.getElementById('c2');
    canvas2.style.visibility = 'hidden';
    const UI = document.getElementById('UI');
    UI.style.pointerEvents = 'none';
    UI.style.visibility = 'hidden';
    const chat = document.getElementById('chat');
    chat.style.visibility = 'hidden';
};


export function goToYamaOptions() {
    // hide loading screen
    const loadScreen = document.getElementById('loading-screen');
    loadScreen.style.visibility = 'hidden';

    // hide welcome screen
    const welcomeScreen = document.getElementById('welcome-screen');
    welcomeScreen.style.pointerEvents = 'none';
    welcomeScreen.style.visibility = 'hidden';

    // show options screen
    const yamaOptionsScreen = document.getElementById('yama-options-screen');
    yamaOptionsScreen.style.pointerEvents = 'all';
    yamaOptionsScreen.style.visibility = 'visible';

    // hide game elements
    const canvas = document.getElementById('c');
    canvas.style.pointerEvents = 'none';
    canvas.style.visibility = 'hidden';
    const canvas2 = document.getElementById('c2');
    canvas2.style.visibility = 'hidden';
    const UI = document.getElementById('UI');
    UI.style.pointerEvents = 'none';
    UI.style.visibility = 'hidden';
    const chat = document.getElementById('chat');
    chat.style.visibility = 'hidden';
};


function launchGauntlet() {
    // hide loading screen
    const loadScreen = document.getElementById('loading-screen');
    loadScreen.style.visibility = 'hidden';

    // hide welcome screen
    const welcomeScreen = document.getElementById('welcome-screen');
    welcomeScreen.style.pointerEvents = 'none';
    welcomeScreen.style.visibility = 'hidden';

    // hide options screen
    const gauntletOptionsScreen = document.getElementById('gauntlet-options-screen');
    gauntletOptionsScreen.style.pointerEvents = 'none';
    gauntletOptionsScreen.style.visibility = 'hidden';

    // show game screen
    const canvas = document.getElementById('c');
    canvas.style.pointerEvents = 'all';
    canvas.style.visibility = 'visible';
    const canvas2 = document.getElementById('c2');
    canvas2.style.visibility = 'visible';
    const UI = document.getElementById('UI');
    UI.style.pointerEvents = 'all';
    UI.style.visibility = 'visible';
    const chat = document.getElementById('chat');
    chat.style.visibility = 'visible';

    // parse options
    let styles;
    const weapons = document.querySelector('#gauntlet-options-form input[name="weapons"]:checked').value;
    if (weapons === 'rangedAndMelee') {
        styles =  ['Ranged', 'Melee'];
    } else if (weapons === 'rangedAndMagic') {
        styles = ['Ranged', 'Magic']
    } else if (weapons === 'magicAndMelee') {
        styles = ['Magic', 'Melee'];
    };
    const options = {
        'attack': document.querySelector('#gauntlet-options-form #stat-block #attack').value,
        'strength': document.querySelector('#gauntlet-options-form #stat-block #strength').value,
        'defence': document.querySelector('#gauntlet-options-form #stat-block #defence').value,
        'ranged': document.querySelector('#gauntlet-options-form #stat-block #ranged').value,
        'magic': document.querySelector('#gauntlet-options-form #stat-block #magic').value,
        'hitpoints': document.querySelector('#gauntlet-options-form #stat-block #hitpoints').value,
        'prayer': document.querySelector('#gauntlet-options-form #stat-block #prayer').value,
        'styles': styles,
        'fight': document.querySelector('#gauntlet-options-form input[name="fight"]:checked').value,
        'invincibility': document.querySelector('#gauntlet-options-form #invincibility').checked,
        'infinitePrayer': document.querySelector('#gauntlet-options-form #infinitePrayer').checked,
        'infiniteRun': document.querySelector('#gauntlet-options-form #infiniteRun').checked
    };

    // run game code with options
    simGauntlet(modelMap, modelKey, imageMap, soundMap, options);
};


function launchWardens() {
    // hide loading screen
    const loadScreen = document.getElementById('loading-screen');
    loadScreen.style.visibility = 'hidden';

    // hide welcome screen
    const welcomeScreen = document.getElementById('welcome-screen');
    welcomeScreen.style.pointerEvents = 'none';
    welcomeScreen.style.visibility = 'hidden';

    // hide options screen
    const wardensOptionsScreen = document.getElementById('wardens-options-screen');
    wardensOptionsScreen.style.pointerEvents = 'none';
    wardensOptionsScreen.style.visibility = 'hidden';

    // show game screen
    const canvas = document.getElementById('c');
    canvas.style.pointerEvents = 'all';
    canvas.style.visibility = 'visible';
    const canvas2 = document.getElementById('c2');
    canvas2.style.visibility = 'visible';
    const UI = document.getElementById('UI');
    UI.style.pointerEvents = 'all';
    UI.style.visibility = 'visible';
    const chat = document.getElementById('chat');
    chat.style.visibility = 'visible';

    // parse options
    const options = {
        'accuracy': document.querySelector('#wardens-options-form #stat-block #accuracy').value,
        'minHit': document.querySelector('#wardens-options-form #stat-block #minHit').value,
        'maxHit': document.querySelector('#wardens-options-form #stat-block #maxHit').value,
        'attackSpeed': document.querySelector('#wardens-options-form #stat-block #speed').value,
        'hitpoints': document.querySelector('#wardens-options-form #stat-block #hitpoints').value,
        'prayer': document.querySelector('#wardens-options-form #stat-block #prayer').value,
        'lightning': document.querySelector('#wardens-options-form #lightning').checked,
        'prayerProjectiles': document.querySelector('#wardens-options-form #prayerProjectiles').checked,
        'fallingBoulders': document.querySelector('#wardens-options-form #fallingBoulders').checked,
        'invincibility': document.querySelector('#wardens-options-form #invincibility').checked,
        'infinitePrayer': document.querySelector('#wardens-options-form #infinitePrayer').checked,
        'infiniteRun': document.querySelector('#wardens-options-form #infiniteRun').checked
    };

    // run game code with options
    simWardens(modelMap, modelKey, imageMap, soundMap, options);
};


function launchYama() {
    // hide loading screen
    const loadScreen = document.getElementById('loading-screen');
    loadScreen.style.visibility = 'hidden';

    // hide welcome screen
    const welcomeScreen = document.getElementById('welcome-screen');
    welcomeScreen.style.pointerEvents = 'none';
    welcomeScreen.style.visibility = 'hidden';

    // hide options screen
    const yamaOptionsScreen = document.getElementById('yama-options-screen');
    yamaOptionsScreen.style.pointerEvents = 'none';
    yamaOptionsScreen.style.visibility = 'hidden';

    // show game screen
    const canvas = document.getElementById('c');
    canvas.style.pointerEvents = 'all';
    canvas.style.visibility = 'visible';
    const canvas2 = document.getElementById('c2');
    canvas2.style.visibility = 'visible';
    const UI = document.getElementById('UI');
    UI.style.pointerEvents = 'all';
    UI.style.visibility = 'visible';
    const chat = document.getElementById('chat');
    chat.style.visibility = 'visible';

    // parse options
    const options = {
        'meleeAccuracy': document.querySelector('#yama-options-form #stat-block #meleeAccuracy').value,
        'meleeMaxHit': document.querySelector('#yama-options-form #stat-block #meleeMaxHit').value,
        'magicAccuracy': document.querySelector('#yama-options-form #stat-block #magicAccuracy').value,
        'magicMaxHit': document.querySelector('#yama-options-form #stat-block #magicMaxHit').value,
        'hitpoints': document.querySelector('#yama-options-form #stat-block #hitpoints').value,
        'prayer': document.querySelector('#yama-options-form #stat-block #prayer').value,
        // 'pursuit': document.querySelector('#yama-options-form #pursuit').checked,
        'invincibility': document.querySelector('#yama-options-form #invincibility').checked,
        'infinitePrayer': document.querySelector('#yama-options-form #infinitePrayer').checked,
        'infiniteRun': document.querySelector('#yama-options-form #infiniteRun').checked
    };

    // run game code with options
    simYama(modelMap, modelKey, imageMap, soundMap, options);
};


const gauntletOptionsButton = document.getElementById('gauntlet-options-button');
gauntletOptionsButton.onclick = goToGauntletOptions;

const wardensOptionsButton = document.getElementById('wardens-options-button');
wardensOptionsButton.onclick = goToWardensOptions;

const yamaOptionsButton = document.getElementById('yama-options-button');
yamaOptionsButton.onclick = goToYamaOptions;

const goBackButtons = document.querySelectorAll('.go-back-button');
goBackButtons.forEach(b => b.onclick = welcome);

const launchGauntletButton = document.getElementById('launch-gauntlet-button');
launchGauntletButton.onclick = launchGauntlet;

const launchWardensButton = document.getElementById('launch-wardens-button');
launchWardensButton.onclick = launchWardens;

const launchYamaButton = document.getElementById('launch-yama-button');
launchYamaButton.onclick = launchYama;


await loadAssets();
await loadModels();
welcome();