import { Mesh, PlaneGeometry, ShaderMaterial, Uniform, Color } from 'three';
import { animate, linear } from 'animejs';
import { screenMask } from '../components/basic/colorBase';

const screenMaskCssId = '#screen-mask';
const screenMaskFadeInColor = screenMask.fadeIn;
const screenMaskFadeOutColor = screenMask.fadeOut;

export default class ScreenMask {

    constructor() {

        this.setMask();
        this.screenMaskElement = document.querySelector(screenMaskCssId);
        this.builderLoadingRoller();
        this.screenMaskElement.appendChild(this.loadingRoller);
        // this.screenMaskElement.remove();

    }

    builderLoadingRoller() {

        this.loadingRoller = document.createElement('div');
        this.loadingRoller.classList.add('lds-roller');

        for (let i = 0; i < 8; i++) {

            const dot = document.createElement('div');
            this.loadingRoller.appendChild(dot);

        }

    }

    setMask() {

        this.maskGeometry = new PlaneGeometry(2, 2, 1, 1);
        this.maskMaterial = new ShaderMaterial({
            transparent: true,
            uniforms: {
                uAlpha: new Uniform(1),
                uColor: new Uniform(new Color('#ff0000'))
            },
            vertexShader: `
                void main()
                {
                    gl_Position = vec4(position, 1.0);
                }
            `,
            fragmentShader: `
                uniform float uAlpha;
                uniform vec3 uColor;

                void main()
                {
                    gl_FragColor = vec4(uColor, uAlpha);
                }
            `
        });

        this.mesh = new Mesh(this.maskGeometry, this.maskMaterial);

    }

    reset() {

        this.maskMaterial.uniforms.uAlpha.value = 1;

    }

    addScreenMask() {

        document.body.append(this.screenMaskElement);
        this.screenMaskElement.style.opacity = 1;

    }

    screenMaskFadeIn(onUpdate, onComplete) {

        this.screenMaskElement.style.opacity = 0;
        this.screenMaskElement.style.backgroundColor = screenMaskFadeInColor;
        document.body.append(this.screenMaskElement);
        animate(screenMaskCssId, {
            opacity: {
                to: 1,
                duration: 500,
                ease: linear()
            },
            onUpdate: () => {

                // console.log('fadein');
                onUpdate?.();

            },
            onComplete: () => {

                onComplete?.();

            }
        });

    }

    screenMaskFadeOut(onBegin, onUpdate, onComplete) {
        
        this.screenMaskElement.style.backgroundColor = screenMaskFadeOutColor;
        this.screenMaskElement.style.opacity = 1;
        animate(screenMaskCssId, {
            opacity: {
                to: 0,
                duration: 500,
                ease: linear()
            },
            onUpdate: () => {

                onUpdate?.();

            },
            onComplete: () => {
                
                onComplete?.();
                this.screenMaskElement.remove();

            }
        });

    }

    fadeIn(onUpdate, onComplete) {

        this.maskMaterial.uniforms.uColor.value.set('#00ff00');
        animate(this.maskMaterial.uniforms.uAlpha, {
            value: {
                to: 1,
                duration: 1300,
                ease: linear()
            },
            onUpdate: () => {

                // console.log('fadein');
                onUpdate?.();

            },
            onComplete: () => {

                onComplete?.();

            }
        });

    }

    fadeOut(onUpdate, onComplete) {

        this.maskMaterial.uniforms.uColor.value.set('#ff0000');
        animate(this.maskMaterial.uniforms.uAlpha, {
            value: {
                to: 0,
                duration: 1300,
                ease: linear()
            },
            onUpdate: () => {

                onUpdate?.();

            },
            onComplete: () => {
                
                onComplete?.();

            }
        });

    }

};