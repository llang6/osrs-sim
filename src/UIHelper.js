export class UIHelper {

    showClickboxes = false;

    marginHorizontalHP = 10;
    marginVerticalHP = 20;

    runAnchorX = 11;
    runAnchorY = 168;
    runSquareWidth = 45;
    runSquareHeight = 45;

    selectInventoryAnchorX = 132;
    selectInventoryAnchorY = 295;
    selectInventorySquareWidth = 41;
    selectInventorySquareHeight = 45;

    selectPrayerAnchorX = 212;
    selectPrayerAnchorY = 295;
    selectPrayerSquareWidth = 41;
    selectPrayerSquareHeight = 45;

    inventoryAnchorX = 46;
    inventoryAnchorY = 348;
    inventorySquareWidth = 53;
    inventorySquareHeight = 43;

    prayerAnchorX = 42;
    prayerAnchorY = 348;
    prayerSquareWidth = 44;
    prayerSquareHeight = 45;

    constructor(canvas, imageMap, data) {

        this.canvas = canvas;
        this.imageMap = imageMap;
        this.data = data;

        this.getClickboxes();

    };

    getClickboxes() {

        this.clickboxes = [];

        this.clickboxes.push({
            'x': this.runAnchorX, 
            'y': this.runAnchorY, 
            'width': this.runSquareWidth, 
            'height': this.runSquareHeight,
            'appliesTo': 'all',
            'key': `run`
        });

        this.clickboxes.push({
            'x': this.selectInventoryAnchorX, 
            'y': this.selectInventoryAnchorY, 
            'width': this.selectInventorySquareWidth, 
            'height': this.selectInventorySquareHeight,
            'appliesTo': 'all',
            'key': `inv`
        });

        this.clickboxes.push({
            'x': this.selectPrayerAnchorX, 
            'y': this.selectPrayerAnchorY, 
            'width': this.selectPrayerSquareWidth, 
            'height': this.selectPrayerSquareHeight,
            'appliesTo': 'all',
            'key': `prayer`
        });

        for (let slot = 0; slot < 30; slot++) {
            const y = Math.floor(slot / 5);
            const x = slot - 5 * y;
            this.clickboxes.push({
                'x': this.prayerAnchorX + x * this.prayerSquareWidth, 
                'y': this.prayerAnchorY + y * this.prayerSquareHeight, 
                'width': this.prayerSquareWidth, 
                'height': this.prayerSquareHeight,
                'appliesTo': 'uiPrayer',
                'key': `prayer${slot}`
            });
        };

        for (let slot = 0; slot < 28; slot++) {
            const y = Math.floor(slot / 4);
            const x = slot - 4 * y;
            this.clickboxes.push({
                'x': this.inventoryAnchorX + x * this.inventorySquareWidth, 
                'y': this.inventoryAnchorY + y * this.inventorySquareHeight, 
                'width': this.inventorySquareWidth, 
                'height': this.inventorySquareHeight,
                'appliesTo': 'uiInventory',
                'key': `inv${slot}`
            });
        };

    };

    isInClickbox(cb, coord) {

        const { x, y } = coord;
        return (
            (x >= cb.x) && (x < cb.x + cb.width) && 
            (y >= cb.y) && (y < cb.y + cb.height)
        );

    };

    findClicked(coord) {

        let clickboxes = this.clickboxes.filter(cb => 
            cb.appliesTo === 'all' || cb.appliesTo === this.data.game.UI.window
        );
        for (let clickbox of clickboxes) {
            if (this.isInClickbox(clickbox, coord)) {
                return clickbox.key;
            };
        };
        return null;

    };

    update() {

        // clear canvas
        const ctx = this.canvas.getContext('2d');
        ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);

        // draw objects:

        // --- UI image
        ctx.drawImage(
            this.imageMap[`${this.data.game.UI.window}`],
            0, 0, 1750, 4083,
            0, 0, this.canvas.width, this.canvas.height
        );

        // --- active prayer highlight(s)
        if (this.data.game.UI.window === 'uiPrayer') {
            let keys = Object.keys(this.data.game.UI.prayerMapping);
            keys = keys.filter((k) => 
                (
                    this.data.game.UI.prayerMapping[k] === `protect${this.data.player.protectionPrayer}` ||
                    this.data.game.UI.prayerMapping[k] === `protect${this.data.requests.protectionPrayer}` || 
                    this.data.game.UI.prayerMapping[k] === `${this.data.player.offensivePrayer}` || 
                    this.data.game.UI.prayerMapping[k] === `${this.data.requests.offensivePrayer}`
                )
            );
            const cbs = this.clickboxes.filter((c) => keys.some((k) => c.key === k));
            cbs.forEach((cb) => {
                const [x, y] = [cb.x + cb.width / 2, cb.y + cb.height / 2];
                const r = Math.max(cb.width / 2, cb.height / 2);
                ctx.beginPath();
                ctx.arc(x, y, r, 0, 2 * Math.PI);
                ctx.closePath();
                ctx.fillStyle = 'rgba(255, 255, 0, 0.5)'; // yellow with 50% opacity
                ctx.fill();
            });
        };

        // --- inventory icons
        const iconScale = 0.85;
        if (this.data.game.UI.window === 'uiInventory') {
            let imName;
            let width;
            let height;
            let cb;
            const value = this.data.game.UI.inventoryMapping['inv0'];
            if (value) {
                if (value === 'Melee') {
                    imName = 'crystalHalberd';
                    width = 1143;
                    height = 1457;
                }
                else if (value === 'Ranged') {
                    imName = 'crystalBow';
                    width = 1491;
                    height = 1237;
                }
                else if (value === 'Magic') {
                    imName = 'crystalStaff';
                    width = 1123;
                    height = 1456;
                };
                cb = this.clickboxes.filter(c => c.key === 'inv0')[0];
                ctx.drawImage(
                    this.imageMap[imName],
                    0, 0, width, height,
                    cb.x + cb.width * (1 - iconScale) / 2, 
                    cb.y + cb.height * (1 - iconScale) / 2, 
                    cb.width * iconScale, cb.height * iconScale
                );
            };

            cb = this.clickboxes.filter(c => c.key === 'inv4')[0];
            ctx.drawImage(
                this.imageMap['paddlefish'],
                0, 0, 1433, 1164,
                cb.x + cb.width * (1 - iconScale) / 2, 
                cb.y + cb.height * (1 - iconScale) / 2, 
                cb.width * iconScale, cb.height * iconScale
            );

            cb = this.clickboxes.filter(c => c.key === 'inv8')[0];
            ctx.drawImage(
                this.imageMap['egniol'],
                0, 0, 1579, 1537,
                cb.x + cb.width * (1 - iconScale) / 2, 
                cb.y + cb.height * (1 - iconScale) / 2, 
                cb.width * iconScale, cb.height * iconScale
            );
        };

        // test click zones
        if (this.showClickboxes) {
            this.clickboxes.forEach((cb) => {
                if (cb.appliesTo === 'all' || cb.appliesTo === this.data.game.UI.window) {
                    ctx.strokeStyle = 'green';
                    ctx.strokeRect(cb.x, cb.y, cb.width, cb.height);
                };
            });
        };

        // --- status bars
        ctx.font = "16px RuneScape UF";
        ctx.textAlign = 'center';

        // --- boss health bar
        ctx.fillStyle = 'black';
        ctx.fillText(
            `Boss Health (Phase ${this.data.boss ? this.data.boss.phase : undefined}):`, 
            this.canvas.width / 2, this.marginVerticalHP
        );
        ctx.fillStyle = 'black';
        const outlineWidth = this.canvas.width - 2 * this.marginHorizontalHP;
        ctx.fillRect(this.marginHorizontalHP, this.marginVerticalHP + 10, outlineWidth, 20);
        ctx.fillStyle = 'red';
        const fullBarWidth = outlineWidth - 4;
        ctx.fillRect(this.marginHorizontalHP + 2, this.marginVerticalHP + 12, fullBarWidth, 16);
        ctx.fillStyle = 'green';
        const bossBarWidth = ((this.data.boss ? this.data.boss.health : 99) / (this.data.boss ? this.data.boss.stats.lvlHitpoints : 99)) * fullBarWidth;
        ctx.fillRect(this.marginHorizontalHP + 2, this.marginVerticalHP + 12, bossBarWidth, 16);
        ctx.fillStyle = 'white';
        ctx.fillText(
            `${this.data.boss ? this.data.boss.health : 99} / ${this.data.boss ? this.data.boss.stats.lvlHitpoints : 99}`, 
            this.canvas.width / 2, this.marginVerticalHP + 25
        );

        // --- player health bar
        ctx.fillStyle = 'black';
        ctx.fillText(
            `Player HP:`, 
            this.canvas.width / 2, this.marginVerticalHP + 50
        );
        ctx.fillStyle = 'black';
        ctx.fillRect(this.marginHorizontalHP, this.marginVerticalHP + 60, outlineWidth, 20);
        ctx.fillStyle = 'red';
        ctx.fillRect(this.marginHorizontalHP + 2, this.marginVerticalHP + 62, fullBarWidth, 16);
        ctx.fillStyle = 'green';
        const playerHPBarWidth = (Math.max(this.data.player.health, 0) / this.data.player.stats.lvlHitpoints) * fullBarWidth;
        ctx.fillRect(this.marginHorizontalHP + 2, this.marginVerticalHP + 62, playerHPBarWidth, 16);
        ctx.fillStyle = 'white';
        ctx.fillText(
            `${Math.max(this.data.player.health, 0)} / ${this.data.player.stats.lvlHitpoints}`, 
            this.canvas.width / 2, this.marginVerticalHP + 75
        );

        // --- player prayer bar
        ctx.fillStyle = 'black';
        ctx.fillText(
            `Player Prayer:`, 
            this.canvas.width / 2, this.marginVerticalHP + 100
        );
        ctx.fillStyle = 'black';
        ctx.fillRect(this.marginHorizontalHP, this.marginVerticalHP + 110, outlineWidth, 20);
        ctx.fillStyle = 'brown';
        ctx.fillRect(this.marginHorizontalHP + 2, this.marginVerticalHP + 112, fullBarWidth, 16);
        ctx.fillStyle = 'cyan';
        const playerPrayerBarWidth = (Math.max(this.data.player.prayerPoints, 0) / this.data.player.stats.lvlPrayer) * fullBarWidth;
        ctx.fillRect(this.marginHorizontalHP + 2, this.marginVerticalHP + 112, playerPrayerBarWidth, 16);
        ctx.fillStyle = 'black';
        ctx.fillText(
            `${Math.max(this.data.player.prayerPoints, 0)} / ${this.data.player.stats.lvlPrayer}`, 
            this.canvas.width / 2, this.marginVerticalHP + 125
        );

        // --- player run energy bar
        let cb = this.clickboxes.filter(c => c.key === 'run')[0];
        ctx.drawImage(
            this.imageMap[this.data.player.isRun ? 'run' : 'walk'],
            0, 0, 240, 240,
            cb.x + cb.width * (1 - 0.95) / 2, 
            cb.y + cb.height * (1 - 0.95) / 2, 
            cb.width * 0.95, cb.height * 0.95
        );

        ctx.fillStyle = 'black';
        ctx.fillText(
            `Player Run:`, 
            this.canvas.width / 2, this.marginVerticalHP + 150
        );
        ctx.fillStyle = 'black';
        ctx.fillRect(this.marginHorizontalHP + 50, this.marginVerticalHP + 160, outlineWidth - 50, 20);
        ctx.fillStyle = 'brown';
        ctx.fillRect(this.marginHorizontalHP + 52, this.marginVerticalHP + 162, fullBarWidth - 50, 16);
        ctx.fillStyle = 'yellow';
        const playerRunBarWidth = (Math.floor(this.data.player.runEnergy / 100) / 100) * (fullBarWidth - 50);
        ctx.fillRect(this.marginHorizontalHP + 52, this.marginVerticalHP + 162, playerRunBarWidth, 16);
        ctx.fillStyle = 'black';
        ctx.fillText(
            `${Math.floor(this.data.player.runEnergy / 100)}`, 
            this.marginHorizontalHP + 50 + (fullBarWidth - 50) / 2, this.marginVerticalHP + 175
        );

    };

};
