const basic = '#ffffff';
const white = '#ffffff';
const black = '#000000';
const yankeesBlue = '#0C2340';
const violetBlue = '#324AB2';
const independence = '#4C516D';
const spaceCadet = '#1E2952';
const deepSkyBlue = '#00BFFF';
const lightSkyBlue = '#b3ecff';
const TVNoise = '#c9ecfd';
const green = '#00ff00';
const red = '#ff0000';
const blue = '#0000ff';
const yellow = '#ffff00';
const orange = '#ffa500';
const khaki = '#F0E68C';
const seaSaltLight = '#4b6cb7';
const seaSaltHeavy = '#182848';
const moonlitAsteroidHeavier = '#111111';
const moonlitAsteroidLight = '#2c5364';
const moonlitAsteroidMedium = '#203A43';
const moonlitAsteroidHeavy = '#0F2027';
const BB = '#ffffff';
const BS = '#FFC72C';
const BF = '#FFD700';
const BF2 = '#FF6347';
const BBW = '#00ff00';
const intersect = '#FF2400';
const specular = '#111111';

// ui
const labelBackground = '#555555';
const labelForbidden = '#FF0800';
const screenMask = {
    fadeIn: '#202020',
    fadeOut: '#202020'
}

// AI color codes
const AI = {
    targetInRange: '#FF2400'
};

function hexToRGBA(hex, opacity = 1) {

    hex = hex.toString(16);
    hex = hex.length === 0 ? `000000` :
        hex.length === 1 ? `00000${hex}` :
            hex.length === 2 ? `0000${hex}` :
                hex.length === 3 ? `000${hex}` :
                    hex.length === 4 ? `00${hex}` :
                        hex.length === 5 ? `0${hex}` :
                            hex;
    // Remove 0x or # prefix if present
    let cleanHex = hex.startsWith("0x") ? hex.substring(2) : hex;
    cleanHex = cleanHex.startsWith("#") ? cleanHex.substring(1) : cleanHex;

    // Handle 3-digit hex (e.g., #F00 becomes #FF0000)
    if (cleanHex.length === 3) {
        cleanHex = cleanHex[0] + cleanHex[0] + cleanHex[1] + cleanHex[1] + cleanHex[2] + cleanHex[2];
    }

    // Parse individual color components
    const r = parseInt(cleanHex.substring(0, 2), 16);
    const g = parseInt(cleanHex.substring(2, 4), 16);
    const b = parseInt(cleanHex.substring(4, 6), 16);

    // Return the RGB string
    return `rgba(${r}, ${g}, ${b}, ${opacity})`;

}

function colorStr(r, g, b, a = 1) {

    return `rgba(${r},${g},${b},${a})`;

}

function colorHex(r, g, b) {

    let rr = r.toString(16);
    let gg = g.toString(16);
    let bb = b.toString(16);

    if (rr.length < 2) rr = '0' + rr;
    if (gg.length < 2) gg = '0' + gg;
    if (bb.length < 2) bb = '0' + bb;

    const hex = `#${rr}${gg}${bb}`;

    return hex;

}

function colorArr(objColor) {

    const color = objColor.clone().convertLinearToSRGB();
    return [Math.round(color.r * 255), Math.round(color.g * 255), Math.round(color.b * 255)];

}

export {
    basic,
    white,
    black,
    yankeesBlue,
    violetBlue,
    independence,
    spaceCadet,
    deepSkyBlue,
    lightSkyBlue,
    TVNoise,
    green,
    red,
    blue,
    yellow,
    orange,
    khaki,
    seaSaltLight,
    seaSaltHeavy,
    moonlitAsteroidHeavier,
    moonlitAsteroidLight,
    moonlitAsteroidMedium,
    moonlitAsteroidHeavy,   
    BB,
    BS,
    BF,
    BF2,
    BBW,
    intersect,
    specular,
    labelBackground,
    labelForbidden,
    screenMask,
    AI,
    colorStr,
    colorHex,
    colorArr,
    hexToRGBA
}