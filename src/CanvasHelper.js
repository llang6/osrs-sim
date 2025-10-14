import * as THREE from 'three';


export class CanvasHelper {

    _clickXNFrames = 10;
    _clickXWidth = 30;
    _clickXHeight = 30;
    clickXRenderWidth = 20;
    clickXRenderHeight = 20;
    clickXOffsetX = -10;
    clickXOffsetY = -10;

    hitsplatRenderWidth = 30;
    hitsplatRenderHeight = 30;
    hitsplatTextOffsetX = 15;
    hitsplatTextOffsetY = 19;
    hitsplatOffsets = {
        0: [-15, -15],
        1: [-15, -45],
        2: [-40, -30],
        3: [10, -30]
    };

    constructor(canvas, camera, scene, imageMap, gameProperties, data) {

        this.canvas = canvas;
        this.camera = camera;
        this.scene = scene;
        this.imageMap = imageMap;
        this.gameProperties = gameProperties;
        this.data = data;
        
        this.clickX = null;
        this.objectsWithOverheads = [];

    };

    drawX(color, position, duration) {

        this.clickX = {
            'color': color,
            'position': position,
            'duration': duration,
            'timer': new THREE.Clock()
        };

    };

    // drawHitsplat(color, value, target, duration, offsetX=-15, offsetY=4) {

    //     // calculate index (for multiple hitsplats on same target)
    //     const existingSplats = this.hitsplats.filter(h => h.target.name === target.name);
    //     let index = 0;
    //     if (existingSplats.length) {
    //         index = (existingSplats[existingSplats.length - 1].index + 1) % 4;
    //     };

    //     this.hitsplats.push({
    //         'color': color,
    //         'value': value,
    //         'target': target,
    //         'duration': duration,
    //         'timer': new THREE.Clock(),
    //         'offsetX': offsetX,
    //         'offsetY': offsetY,
    //         'index': index
    //     });

    // };

    update() {

        // clear canvas
        const ctx = this.canvas.getContext('2d');
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
        
        // update timers (delete objects if time expired)
        if (this.clickX) {
            if (this.clickX.timer.getElapsedTime() > this.clickX.duration) {
                this.clickX = null;
            };
        };

        if (this.data.player.hitsplats.length) {
            this.data.player.hitsplats = this.data.player.hitsplats.filter(
                (obj) => obj.timer.getElapsedTime() <= obj.duration
            );
        };

        if (this.data.boss && this.data.boss.hitsplats.length) {
            this.data.boss.hitsplats = this.data.boss.hitsplats.filter(
                (obj) => obj.timer.getElapsedTime() <= obj.duration
            );
        };

        if (this.data.game.tickChange) {
            this.data.player.overheadHPTimer = Math.max(this.data.player.overheadHPTimer - 1, 0);
            if (this.data.boss) {this.data.boss.overheadHPTimer = Math.max(this.data.boss.overheadHPTimer - 1, 0)};
        };

        // draw objects:

        // test
        // const bossHull = this.scene.getObjectByName('bossHull');
        // const pos = new THREE.Vector3();
        // bossHull.getWorldPosition(pos);
        // pos.project(this.camera);
        // if (pos.x >= -1 && pos.x <= 1 && pos.y >= -1 && pos.y <= 1) {
        //     const x = (pos.x * this.canvas.width / 2) + this.canvas.width / 2;
        //     const y = - (pos.y * this.canvas.height / 2) + this.canvas.height / 2;
        //     ctx.drawImage(
        //         this.imageMap[`redHitsplat`], 
        //         x - 15, y - 15, 30, 30
        //     );
        // };

        // click x
        if (this.clickX) {
            const iFrame = Math.min(Math.max(
                Math.ceil(this.clickX.timer.getElapsedTime() / this.clickX.duration * (this._clickXNFrames - 1)), 
                1), this._clickXNFrames - 1);
            ctx.drawImage(
                this.imageMap[`${this.clickX.color}X`], 
                this._clickXWidth * iFrame, 0, 
                this._clickXWidth, this._clickXHeight,
                this.clickX.position.x + this.clickXOffsetX, this.clickX.position.y + this.clickXOffsetY, 
                this.clickXRenderWidth, this.clickXRenderHeight
            );
        };

        // render player hitsplats
        if (this.data.player.hitsplats.length && this.gameProperties.renderHitsplats) {
            for (let hitsplat of this.data.player.hitsplats) {
                const position = this.data.player.hull.position.clone();
                position.y += this.data.player._hitsplatOffsetY;
                position.project(this.camera);
                if (position.x >= -1 && position.x <= 1 && position.y >= -1 && position.y <= 1) {
                    const x = (position.x * this.canvas.width / 2) + this.canvas.width / 2;
                    const y = - (position.y * this.canvas.height / 2) + this.canvas.height / 2;
                    const [pixelOffsetX, pixelOffsetY] = this.hitsplatOffsets[hitsplat.indexPosition];
                    let color = 'red'; 
                    if (hitsplat.value === 0) {
                        color = 'blue';
                    } else if (hitsplat.value < 0) {
                        color = 'purple';
                    };
                    ctx.drawImage(
                        this.imageMap[`${color}Hitsplat`], 
                        x + pixelOffsetX, y + pixelOffsetY, 
                        this.hitsplatRenderWidth, this.hitsplatRenderHeight
                    );
                    ctx.font = "14px RuneScape UF";
                    ctx.textAlign = 'center';
                    ctx.fillStyle = 'white';
                    ctx.fillText(
                        `${Math.abs(hitsplat.value)}`, 
                        x + pixelOffsetX + this.hitsplatTextOffsetX, y + pixelOffsetY + this.hitsplatTextOffsetY
                    );
                };
            };
        };

        // render player HP bar
        if (this.data.player.overheadHPTimer > 0) {
            const position = this.data.player.hull.position.clone();
            position.y += this.data.player._overheadHPOffsetY;
            position.project(this.camera);
            if (position.x >= -1 && position.x <= 1 && position.y >= -1 && position.y <= 1) {
                const x = (position.x * this.canvas.width / 2) + this.canvas.width / 2;
                const y = - (position.y * this.canvas.height / 2) + this.canvas.height / 2;
                ctx.fillStyle = 'red';
                ctx.fillRect(x - 50 / 2, y - 6 / 2, 50, 6);
                const proportion = this.data.player.health / this.data.player.stats.lvlHitpoints;
                ctx.fillStyle = 'green';
                ctx.fillRect(x - 50 / 2, y - 6 / 2, proportion * 50, 6);
            };
        };

        // render boss hitsplats
        if (this.data.boss && this.data.boss.hitsplats.length && this.gameProperties.renderHitsplats) {
            for (let hitsplat of this.data.boss.hitsplats) {
                const position = this.data.boss.hull.position.clone();
                position.y += this.data.boss._hitsplatOffsetY;
                position.project(this.camera);
                if (position.x >= -1 && position.x <= 1 && position.y >= -1 && position.y <= 1) {
                    const x = (position.x * this.canvas.width / 2) + this.canvas.width / 2;
                    const y = - (position.y * this.canvas.height / 2) + this.canvas.height / 2;
                    const [pixelOffsetX, pixelOffsetY] = this.hitsplatOffsets[hitsplat.indexPosition];
                    let color = 'red'; 
                    if (hitsplat.value === 0) {
                        color = 'blue';
                    } else if (hitsplat.value < 0) {
                        color = 'purple';
                    };
                    ctx.drawImage(
                        this.imageMap[`${color}Hitsplat`], 
                        x + pixelOffsetX, y + pixelOffsetY, 
                        this.hitsplatRenderWidth, this.hitsplatRenderHeight
                    );
                    ctx.font = "14px RuneScape UF";
                    ctx.textAlign = 'center';
                    ctx.fillStyle = 'white';
                    ctx.fillText(
                        `${Math.abs(hitsplat.value)}`, 
                        x + pixelOffsetX + this.hitsplatTextOffsetX, y + pixelOffsetY + this.hitsplatTextOffsetY
                    );
                };
            };
        };

        // render boss HP bar
        if (this.data.boss && this.data.boss.overheadHPTimer > 0) {
            const position = this.data.boss.hull.position.clone();
            position.y += this.data.boss._overheadHPOffsetY;
            position.project(this.camera);
            if (position.x >= -1 && position.x <= 1 && position.y >= -1 && position.y <= 1) {
                const x = (position.x * this.canvas.width / 2) + this.canvas.width / 2;
                const y = - (position.y * this.canvas.height / 2) + this.canvas.height / 2;
                ctx.fillStyle = 'red';
                ctx.fillRect(x - 150 / 2, y - 6 / 2, 150, 6);
                const proportion = this.data.boss.health / this.data.boss.stats.lvlHitpoints;
                ctx.fillStyle = 'green';
                ctx.fillRect(x - 150 / 2, y - 6 / 2, proportion * 150, 6);
            };
        };

        // overhead prayers
        if (this.gameProperties.renderOverheads) {
            for (let obj of this.objectsWithOverheads) {
                if (obj.protectionPrayer) {
                    const position = obj.hull.position.clone();
                    position.y += obj._overheadOffsetY;
                    position.project(this.camera);
                    if (position.x >= -1 && position.x <= 1 && position.y >= -1 && position.y <= 1) {
                        const x = (position.x * this.canvas.width / 2) + this.canvas.width / 2;
                        const y = - (position.y * this.canvas.height / 2) + this.canvas.height / 2;
                        ctx.drawImage(
                            this.imageMap[`protectFrom${obj.protectionPrayer}`], 
                            x - 12.5, y - 25, 
                            25, 25
                        );
                    };
                };
            };
        };

    };

};
