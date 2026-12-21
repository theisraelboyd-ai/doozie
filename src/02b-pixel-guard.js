// ---------- Pixel guard: one broken pixel must not black out the screen ----------
// (12-21 overnight audit: on Tsunami Beach and Sunfall Dunes a frame now and then went two-thirds black.) A
// surface shader that bends its normals can divide by zero on the odd pixel at the edge of a triangle; that pixel
// becomes "not a number". On its own it is a dot nobody sees, but Fancy's bloom blurs it over most of the screen
// and everything it touches turns black for that frame. So every material's final colour is checked here, before
// any shader is compiled, and bloom checks its own input again for the shaders that write their colour directly.
const PIXEL_GUARD = c => `if (!(${c}.r + ${c}.g + ${c}.b < 1.0e6 && ${c}.r + ${c}.g + ${c}.b > -1.0e6)) ${c}.rgb = vec3(0.0); ${c}.rgb = min(max(${c}.rgb, vec3(0.0)), vec3(1000.0));`;
T.ShaderChunk.opaque_fragment += '\n' + PIXEL_GUARD('gl_FragColor');
// (called by 13-fancy-graphics.js on its bloom pass)
function guardBloom(pass) {
  const m = pass.materialHighPassFilter, line = 'vec4 texel = texture2D( tDiffuse, vUv );';
  if (m && m.fragmentShader.includes(line)) { m.fragmentShader = m.fragmentShader.replace(line, line + ' ' + PIXEL_GUARD('texel')); m.needsUpdate = true; }
  else console.warn('bloom guard: shader line not found');
}
