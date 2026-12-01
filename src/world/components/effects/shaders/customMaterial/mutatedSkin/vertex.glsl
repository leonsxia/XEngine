
uniform vec3 uScale;

varying vec3 vPosition;
varying vec2 vUv;

void main()
{
    // varying
    vPosition = position * uScale;
    vUv = uv;
}