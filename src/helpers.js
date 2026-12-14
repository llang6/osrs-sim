import * as THREE from 'three';


export function getTileRelative(tile, direction) {
    const [x, y] = tile;
    switch (direction) {
        case 'N':
            return [x, y - 1];
        case 'NE':
            return [x + 1, y - 1];
        case 'E':
            return [x + 1, y];
        case 'SE':
            return [x + 1, y + 1];
        case 'S':
            return [x, y + 1];
        case 'SW':
            return [x - 1, y + 1];
        case 'W':
            return [x - 1, y];
        case 'NW':
            return [x - 1, y - 1]; 
    };
};

export function getOppositeDirection(direction) {
    switch (direction) {
        case 'N':
            return 'S';
        case 'NE':
            return 'SW';
        case 'E':
            return 'W';
        case 'SE':
            return 'NW';
        case 'S':
            return 'N';
        case 'SW':
            return 'NE';
        case 'W':
            return 'E';
        case 'NW':
            return 'SE'; 
    };
}

export function getAccessoryTiles(tile, size, worldData) {
    const [xSW, ySW] = tile;
    let perimeterTiles = [];
    let meleeTiles = [];
    let underTiles = [];
    for (let x = xSW - 1; x <= xSW + size; x++) {
        for (let y = ySW - size; y <= ySW + 1; y++) {
            if ((y === ySW - size) || (y === ySW + 1)) {
                perimeterTiles.push([x, y]);
                if ((x !== xSW - 1) && (x !== xSW + size)) {
                    meleeTiles.push([x, y]);
                };
            }
            else {
                if ((x === xSW - 1) || (x === xSW + size)) {
                    perimeterTiles.push([x, y]);
                    meleeTiles.push([x, y]);
                }
                else {
                    underTiles.push([x, y]);
                };
            };
        };
    };
    perimeterTiles = perimeterTiles.filter(tile => isValidTile(tile, worldData));
    meleeTiles = meleeTiles.filter(tile => isValidTile(tile, worldData));
    //underTiles = underTiles.filter(tile => isValidTile(tile, worldData));
    return {
        'perimeterTiles': perimeterTiles,
        'meleeTiles': meleeTiles,
        'underTiles': underTiles
    };
};

export function getOrientation(tile0, tile1, size) {
    let orientationPlayerToBoss;
    let orientationBossToPlayer;
    const [x0, y0] = tile0;
    const [x1, y1] = tile1;
    if (x0 < x1) {
        if (y0 < y1 - size + 1) {
            orientationPlayerToBoss = 'SE';
            orientationBossToPlayer = 'NW';
        }
        else if (y0 > y1) {
            orientationPlayerToBoss = 'NE';
            orientationBossToPlayer = 'SW';
        }
        else {
            orientationPlayerToBoss = 'E';
            orientationBossToPlayer = 'W';
        };
    }
    else if (x0 > x1 + size - 1) {
        if (y0 < y1 - size + 1) {
            orientationPlayerToBoss = 'SW';
            orientationBossToPlayer = 'NE';
        }
        else if (y0 > y1) {
            orientationPlayerToBoss = 'NW';
            orientationBossToPlayer = 'SE';
        }
        else {
            orientationPlayerToBoss = 'W';
            orientationBossToPlayer = 'E';
        };
    }
    else {
        if (y0 < y1 - size + 1) {
            orientationPlayerToBoss = 'S';
            orientationBossToPlayer = 'N';
        }
        else if (y0 > y1) {
            orientationPlayerToBoss = 'N';
            orientationBossToPlayer = 'S';
        }
        else {
            orientationPlayerToBoss = null;
            orientationBossToPlayer = null;
        };
    };
    return {
        'orientationPlayerToBoss': orientationPlayerToBoss,
        'orientationBossToPlayer': orientationBossToPlayer
    };
};

export function getTileDistance(tile0, arrayOfTiles) {
    const [x0, y0] = tile0;
    const dist = arrayOfTiles.map((tile1) => 
        Math.max(Math.abs(x0 - tile1[0]), Math.abs(y0 - tile1[1]))
    );
    return Math.min( ...dist );
};

export function isValidTile(tile, worldData, extraBlockedTiles=null) {
    const [x, y] = tile;
    const { width, height, blockedTiles } = worldData;
    const isValidX = (x >= 0) && (x < width);
    const isValidY = (y >= 0) && (y < height);
    const forbiddenTiles = [];
    blockedTiles.forEach((tile) => {forbiddenTiles.push(tile)});
    if (extraBlockedTiles) {
        extraBlockedTiles.forEach((tile) => {forbiddenTiles.push(tile)});
    };
    const isNotBlocked = forbiddenTiles.length ? !(contains(forbiddenTiles, tile)) : true;
    return (isValidX && isValidY && isNotBlocked);
};

export function isValidMultitile(tileSW, size, worldData, extraBlockedTiles=null) {
    if (size === 1) {
        return isValidTile(tileSW, worldData, extraBlockedTiles);
    };
    const multitile = [];
    const [xSW, ySW] = tileSW;
    for (let x = xSW; x < xSW + size; x++) {
        for (let y = ySW; y > ySW - size; y--) {
            multitile.push([x, y]);
        };
    };
    return !(multitile.some(tile => !(isValidTile(tile, worldData))));
};

export function getRandomTile(size, worldData, extraBlockedTiles=null) {
    const choices = [];
    for (let x = 0; x < worldData.width; x++) {
        for (let y = 0; y < worldData.height; y++) {
            if (isValidMultitile([x, y], size, worldData, extraBlockedTiles)) {
                choices.push([x, y]);
            };
        };
    };
    const randInd = Math.floor(Math.random() * choices.length);
    return choices[randInd];
};

export function getRandomNeighbor(tileSW, size, worldData) {
    let choices = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'].map(
        dir => getTileRelative(tileSW, dir)
    );
    choices = choices.filter(tile => isValidMultitile(tile, size, worldData));
    const randInd = Math.floor(Math.random() * choices.length);
    return choices[randInd];
};

export function getHeadingCoord(coord, direction) {
    switch (direction) {
        case 'N':
            return new THREE.Vector3(coord.x, coord.y, coord.z - 1);
        case 'NE':
            return new THREE.Vector3(coord.x + 1, coord.y, coord.z - 1);
        case 'E':
            return new THREE.Vector3(coord.x + 1, coord.y, coord.z);
        case 'SE':
            return new THREE.Vector3(coord.x + 1, coord.y, coord.z + 1);
        case 'S':
            return new THREE.Vector3(coord.x, coord.y, coord.z + 1);
        case 'SW':
            return new THREE.Vector3(coord.x - 1, coord.y, coord.z + 1);
        case 'W':
            return new THREE.Vector3(coord.x - 1, coord.y, coord.z);
        case 'NW':
            return new THREE.Vector3(coord.x - 1, coord.y, coord.z - 1);
    };
};

export function getHeadingDirection(tile1, tile2) {
    const [x0, y0] = tile1;
    const [x1, y1] = tile2;
    const [dx, dy] = [x1 - x0, y1 - y0];
    if (dx > 0) {
        if (dy < 0) {
            return 'NE';
        } else if (dy === 0) {
            return 'E';
        } else {
            return 'SE';
        };
    } else if (dx === 0) {
        if (dy < 0) {
            return 'N';
        } else if (dy === 0) {
            return null;
        } else {
            return 'S';
        };
    } else {
        if (dy < 0) {
            return 'NW';
        } else if (dy === 0) {
            return 'W';
        } else {
            return 'SW';
        };
    };
};

export function contains(arrayOfArrays, array) {
    if (array.length === 0) {throw new Error('Subject tile is empty')};
    if (arrayOfArrays.length === 0) {return false};
    return arrayOfArrays.some(a => 
        (a[0] === array[0]) && (a[1] === array[1])
    );
};

export function tileRange(tile0, tile1) {
    const array = [];
    const [x0, y0] = tile0;
    const [x1, y1] = tile1;
    for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
            array.push([x, y]);
        };
    };
    return array;
};

export function tileSetDiff(arrayOfTiles1, arrayOfTiles2) {
    const array = [];
    for (let tile of arrayOfTiles1) {
        if (!contains(arrayOfTiles2, tile)) {
            array.push(tile);
        };
    };
    return array;
};

export function worldCoord2Tile(coord, gameProperties) {
    // coord is an object with 'x', 'y', and 'z' properties
    // gameProperties must have 'width' (in tiles), 'height' (in tiles), and 'tileSize' (in pixels (?)) properties
    // returned tile is a 2d array of integers
    const { tileSize, width, height } = gameProperties;
    const groundWidth = tileSize * width;
    const groundHeight = tileSize * height;
    return [
        Math.floor((coord.x + groundWidth / 2) / tileSize),
        Math.floor((coord.z + groundHeight / 2) / tileSize)
    ];
};

export function tile2WorldCoord(tile, gameProperties, modelSizeInTiles=1) {
    // tile is a 2d array of integers
    // gameProperties must have 'width' (in tiles), 'height' (in tiles), and 'tileSize' (in pixels (?)) properties
    // returned coord is an object with 'x', 'y', and 'z' properties
    const { tileSize, width, height } = gameProperties;
    const groundWidth = tileSize * width;
    const groundHeight = tileSize * height;
    return new THREE.Vector3(
        tileSize * (0.5 + tile[0]) - groundWidth / 2 + (modelSizeInTiles - 1) * tileSize / 2,
        0,
        tileSize * (0.5 + tile[1]) - groundHeight / 2 - (modelSizeInTiles - 1) * tileSize / 2
    );
};

export function deg2RotArray(degrees) {
    return [0, Math.PI * (1 - degrees / 180), 0];
};

export function rotArray2Deg(array) {
    return 180 * (1 - array[1] / Math.PI);
};

export function shuffle(array) {
    // thanks, Internet!
    // create a shallow copy to avoid modifying the original array
    const shuffled = array.slice(); 
    let currentIndex = shuffled.length;
    let randomIndex;

    // while there remain elements to shuffle ...
    while (currentIndex !== 0) {
        // pick a remaining element
        randomIndex = Math.floor(Math.random() * currentIndex);
        currentIndex--;

        // and swap it with the current element
        [shuffled[currentIndex], shuffled[randomIndex]] = [
        shuffled[randomIndex],
        shuffled[currentIndex],
        ];
    }

    return shuffled;
};

export function getRotationDegrees(point0, point1) {
    const r = point1.clone().sub(point0.clone());
    const x = r.x;
    const y = r.z;
    if (x === 0) {
        if (y < 0) {
            return 0;
        } else if (y > 0) {
            return 180;
        } else {
            return 0; // default if you are in the exact same position as boss (unlikely)
        };
    } else if (y === 0) {
        if (x < 0) {
            return 270;
        } else if (x > 0) {
            return 90;
        };
    };
    const thetaRef = Math.abs(Math.atan(y / x) * 180 / Math.PI);
    if (x > 0 && y > 0) {
        return 90 + thetaRef;
    };
    if (x < 0 && y > 0) {
        return 270 - thetaRef;
    };
    if (x < 0 && y < 0) {
        return 270 + thetaRef;
    };
    if (x > 0 && y < 0) {
        return 90 - thetaRef;
    };
};

export function headingDirection2Deg(direction) {
    switch (direction) {
        case 'N':
            return 0;
        case 'NE':
            return 45;
        case 'E':
            return 90;
        case 'SE':
            return 135;
        case 'S':
            return 180;
        case 'SW':
            return 225;
        case 'W':
            return 270;
        case 'NW':
            return 315;
    }
};

export function addOffsets(vec, offsets) {
    let newVec = vec;
    newVec.x += offsets[0];
    newVec.y += offsets[1];
    newVec.z += offsets[2];
    return newVec;
};

export function get2DTrajectory(arrayOfCoords) {
    // coords are objects with 'x', 'y', and 'z' properties
    return new THREE.SplineCurve(
        arrayOfCoords.map((coord) => 
            coord ? new THREE.Vector2(coord.x, coord.z) : null
        )
    );
};

export function getMovementTrajectories(arrayOfObjects, gameProperties, modelSizeInTiles=1) {
    // each object must have 'tile' and 'heading' properties
    // gameProperties must have 'width' (in tiles), 'height' (in tiles), and 'tileSize' (in pixels (?)) properties
    let arrayOfCoordsMovement = [];
    let arrayOfCoordsHeading = [];
    for (let obj of arrayOfObjects) {
        const coordMovement = tile2WorldCoord(obj.tile, gameProperties, modelSizeInTiles=modelSizeInTiles);
        const coordHeading = getHeadingCoord(coordMovement, obj.heading);
        arrayOfCoordsMovement.push(coordMovement);
        arrayOfCoordsHeading.push(coordHeading);
    };
    return {
        'trajectoryMovement': get2DTrajectory(arrayOfCoordsMovement),
        'trajectoryHeading': get2DTrajectory(arrayOfCoordsHeading)
    };
};

export function makeCamera(fov=40, aspect=2) {
    const zNear = 0.1;
    const zFar = 1000;
    return new THREE.PerspectiveCamera( fov, aspect, zNear, zFar );
};

export function calculatePath(tile0, arrayOfTiles, gameProperties) {
    // use breadth-first-search to find path from tile0 to any tile in 'arrayOfTiles'
    // returns an object with 'pathToTarget' and 'directions' 

    // initialize
    let checkedTiles = [];
    let allData = [];
    let destinationFound = false;
    let neighbor;

    const [x0, y0] = tile0;

    // breadth-first search
    allData.push([{'tile' : [x0, y0], 'depth' : 0, 'backtrack' : ''}]);
    neighbor = [x0, y0];
    if (arrayOfTiles.some((e) => e[0] === x0 && e[1] === y0)) {
        destinationFound = true;
    }
    else {
        for (let depth = 1; depth <= gameProperties.width; depth++) {
            let rowData = [];
            allData.push(rowData);
            for (let i = 0; i < allData[depth - 1].length; i++) {
                let tile = allData[depth - 1][i].tile;
                // W
                neighbor = getTileRelative(tile, 'W');
                if (neighbor[0] >= 0 && neighbor[0] < gameProperties.width && 
                    neighbor[1] >= 0 && neighbor[1] < gameProperties.height && 
                    !checkedTiles.some((e) => e[0] === neighbor[0] && e[1] === neighbor[1])) {
                        allData[depth].push({'tile' : neighbor, 'depth' : depth, 'backtrack' : 'E'});
                        checkedTiles.push(neighbor);
                };
                if (arrayOfTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                    destinationFound = true;
                    break;
                };
                // E
                neighbor = getTileRelative(tile, 'E');
                if (neighbor[0] >= 0 && neighbor[0] < gameProperties.width && 
                    neighbor[1] >= 0 && neighbor[1] < gameProperties.height && 
                    !checkedTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                        allData[depth].push({'tile' : neighbor, 'depth' : depth, 'backtrack' : 'W'});
                        checkedTiles.push(neighbor);
                };
                if (arrayOfTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                    destinationFound = true;
                    break;
                };
                // S
                neighbor = getTileRelative(tile, 'S');
                if (neighbor[0] >= 0 && neighbor[0] < gameProperties.width && 
                    neighbor[1] >= 0 && neighbor[1] < gameProperties.height && 
                    !checkedTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                        allData[depth].push({'tile' : neighbor, 'depth' : depth, 'backtrack' : 'N'});
                        checkedTiles.push(neighbor);
                };
                if (arrayOfTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                    destinationFound = true;
                    break;
                };
                // N
                neighbor = getTileRelative(tile, 'N');
                if (neighbor[0] >= 0 && neighbor[0] < gameProperties.width && 
                    neighbor[1] >= 0 && neighbor[1] < gameProperties.height && 
                    !checkedTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                        allData[depth].push({'tile' : neighbor, 'depth' : depth, 'backtrack' : 'S'});
                        checkedTiles.push(neighbor);
                };
                if (arrayOfTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                    destinationFound = true;
                    break;
                };
                // SW
                neighbor = getTileRelative(tile, 'SW');
                if (neighbor[0] >= 0 && neighbor[0] < gameProperties.width && 
                    neighbor[1] >= 0 && neighbor[1] < gameProperties.height && 
                    !checkedTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                        allData[depth].push({'tile' : neighbor, 'depth' : depth, 'backtrack' : 'NE'});
                        checkedTiles.push(neighbor);
                };
                if (arrayOfTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                    destinationFound = true;
                    break;
                };
                // SE
                neighbor = getTileRelative(tile, 'SE');
                if (neighbor[0] >= 0 && neighbor[0] < gameProperties.width && 
                    neighbor[1] >= 0 && neighbor[1] < gameProperties.height && 
                    !checkedTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                        allData[depth].push({'tile' : neighbor, 'depth' : depth, 'backtrack' : 'NW'});
                        checkedTiles.push(neighbor);
                };
                if (arrayOfTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                    destinationFound = true;
                    break;
                };
                // NW
                neighbor = getTileRelative(tile, 'NW');
                if (neighbor[0] >= 0 && neighbor[0] < gameProperties.width && 
                    neighbor[1] >= 0 && neighbor[1] < gameProperties.height && 
                    !checkedTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                        allData[depth].push({'tile' : neighbor, 'depth' : depth, 'backtrack' : 'SE'});
                        checkedTiles.push(neighbor);
                };
                if (arrayOfTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                    destinationFound = true;
                    break;
                };
                // NE
                neighbor = getTileRelative(tile, 'NE');
                if (neighbor[0] >= 0 && neighbor[0] < gameProperties.width && 
                    neighbor[1] >= 0 && neighbor[1] < gameProperties.height && 
                    !checkedTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                        allData[depth].push({'tile' : neighbor, 'depth' : depth, 'backtrack' : 'SW'});
                        checkedTiles.push(neighbor);
                };
                if (arrayOfTiles.some((e) => e[0] == neighbor[0] && e[1] == neighbor[1])) {
                    destinationFound = true;
                    break;
                };
            };
            if (destinationFound) {
                break;
            };
        };
    };

    // now backtrack to assemble the path(s)
    let pathToTarget = [];
    let currentTile = neighbor;
    pathToTarget.unshift(currentTile);

    let directions = [];
    
    let index = allData.length - 1;
    let arrayOfObjects = allData[index];
    let object = arrayOfObjects.find((e) => 
        e.tile[0] == currentTile[0] && e.tile[1] == currentTile[1]
    );
    let backtrack = object.backtrack;
    while (backtrack != '') {
        directions.unshift(getOppositeDirection(backtrack));

        currentTile = getTileRelative(currentTile, backtrack);
        pathToTarget.unshift(currentTile);
        
        index --;
        arrayOfObjects = allData[index];
        object = arrayOfObjects.find((e) => 
            e.tile[0] == currentTile[0] && e.tile[1] == currentTile[1]
        );
        backtrack = object.backtrack;
    };
    pathToTarget.splice(0, 1);

    return {
        'pathToTarget': pathToTarget,
        'directions': directions
    };
    
};