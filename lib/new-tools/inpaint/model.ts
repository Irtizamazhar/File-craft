/** MI-GAN inpainting model (MIT, Picsart AI Research), installed by scripts/setup-inpaint-model.mjs. */
export const INPAINT_MODEL={
  path:'/models/migan_pipeline_v2.onnx',
  bytes:28079181,
  sha256:'6f1f3530a1a2324b19752018ce756088b07973cda8d7d890034ace5c8a48c40b',
  sizeLabel:'28 MB'
} as const;

/** Messages between the AI Object Remover page and lib/new-tools/inpaint/inpaint.worker.ts. */
export type InpaintRequest={id:number;origin:string;width:number;height:number;rgba:Uint8ClampedArray;hole:Uint8Array};
export type InpaintWarmup={id:0;origin:string;warm:true};
export type InpaintMessage=
  |{id:number;stage:string;progress?:number}
  |{id:number;error:string}
  |{id:number;result:Uint8ClampedArray;inferenceMs:number};
