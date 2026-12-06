varying vec2 vUv;

void main()
{
    // position
    vec4 modelPosition = modelMatrix * vec4(position, 1.0);

    // final position
    gl_Position = projectionMatrix * viewMatrix * modelPosition;

    // varyings
    vUv = uv;
}