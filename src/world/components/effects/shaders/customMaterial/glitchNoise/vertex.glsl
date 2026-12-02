uniform float uTime;
// gui related uniforms
uniform float uGlitchStrengthMod1;
uniform float uGlitchStrengthMod2;
uniform float uGlitchDuration;
uniform float uGlitchStrength;

varying vec3 vPosition;
varying vec2 vUv;

void main()
{
    // position
    vec4 modelPosition = modelMatrix * vec4(position, 1.0);

    // final position
    gl_Position = projectionMatrix * viewMatrix * modelPosition;

    // varyings
    vPosition = modelPosition.xyz;
    vUv = uv;
}