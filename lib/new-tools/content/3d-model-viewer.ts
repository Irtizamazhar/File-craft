import type {ToolContent} from './types';

const content:ToolContent={
  title:'Online 3D Model Viewer - Open GLB, glTF, OBJ and STL Files',
  metaDescription:'View GLB, glTF, OBJ, STL and PLY 3D models in your browser. Rotate, zoom and light the model, check its size and triangle count, and save a screenshot.',
  h1:'Online 3D Model Viewer',
  applicationCategory:'MultimediaApplication',
  features:['GLB, glTF, OBJ (with MTL), STL and PLY files','Rotate, zoom and pan with mouse or touch','Adjustable ambient and key light, light direction and studio reflections','Wireframe, floor grid, axes and background colour','Vertex, triangle, mesh, material and size information','Plays the first animation in GLB and glTF files','PNG screenshots and full-screen view'],
  intro:[
    'Need to check a 3D file before you print it, send it to a client or put it on a website? This viewer opens common 3D formats straight in your browser, with no software to install and no account.',
    'Drop in a GLB, glTF, OBJ, STL or PLY file and the model is centred and framed automatically. Turn it around, zoom in on details, change the lighting and see how many vertices and triangles it has and how big it is.'
  ],
  howToHeading:'How to view a 3D model online',
  steps:[
    'Choose or drop your model file. For a glTF with separate .bin and texture files, or an OBJ with an .mtl file and textures, select all of the files together.',
    'Drag to rotate the model, scroll or pinch to zoom, and right-drag or drag with two fingers to move it.',
    'Adjust the lights, turn on wireframe, the grid or the axes, and pick a background colour.',
    'Check the model details: format, meshes, vertices, triangles, materials and size.',
    'Select Download screenshot to save the current view as a PNG image, or open full screen to present it.'
  ],
  sections:[
    {heading:'Supported 3D formats',list:[
      'GLB and glTF 2.0: the standard format for the web, AR and game engines, with materials, textures and animations. Meshopt-compressed files are supported; Draco and KTX2 (Basis) compressed files are not and show a clear message.',
      'OBJ: a widely used mesh format. Add the matching .mtl file and textures to see colours and images.',
      'STL: the usual format for 3D printing, binary or ASCII. Switch between smooth and flat shading to inspect facets.',
      'PLY: meshes and point clouds from 3D scanners, including vertex colours.'
    ]},
    {heading:'Your files stay on your device',paragraphs:[
      'The model is read from your computer or phone and drawn with WebGL in your browser tab. Nothing is uploaded to Editgoo. When a model refers to other files, such as textures, the viewer only looks for them among the files you selected and never downloads anything from the web addresses inside the model.',
      'Very large models depend on your device’s memory and graphics. If a model is slow or the view goes blank, close other tabs or try a desktop computer.'
    ]}
  ],
  faqs:[
    ['Why are the textures missing from my glTF or OBJ model?','Textures, .bin buffers and .mtl material files are separate files. Select them together with the model file in the file picker (or drag them all in at once). The viewer lists any referenced files it could not find.'],
    ['What units are the dimensions in?','3D files store plain numbers without units. glTF models normally use metres, while STL files for 3D printing usually use millimetres. The viewer shows the numbers stored in the file.'],
    ['Can I open FBX, Blender or USDZ files?','Not directly. Export the model from your 3D program as GLB, glTF, OBJ, STL or PLY. GLB is the best choice because it keeps materials, textures and animations in one file.'],
    ['Why does my model say compressed glTF is not supported?','Draco mesh compression and KTX2 textures need extra decoders that this viewer does not load. Export the model again with that compression turned off. Meshopt-compressed files work.'],
    ['Is there a file size limit?','Each file can be up to 200 MB and all selected files together up to 300 MB. How smoothly a large model runs depends on your device.'],
    ['Are my models uploaded or stored?','No. Everything happens in your browser. Close or reload the page and the model is gone.']
  ],
  related:['png-to-svg','image-to-excel','file-compressor'],
  aside:['GLB, glTF, OBJ, STL and PLY.','Rotate, zoom, light and screenshot in the browser.','Textures are only read from the files you select.','[Vectorise a logo for your model](/png-to-svg) →']
};
export default content;
