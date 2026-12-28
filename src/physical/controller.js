// The drawing and the controller have separate programs. Older scenes kept
// Arduino source on the circuit board or the drawing's circuit layer.
export const controllerOf = circuit => circuit?.diagram?.parts?.find(p => /^wokwi-arduino-(uno|nano|mega)$/.test(p.type));
export const sketchOf = board => controllerOf(board?.circuit)?.sketch ??
  (board?.circuit?.layer ? board.circuit.sketch : board?.code) ?? '';
export const controllerName = part => part && (part.label || 'Arduino ' +
  ({ uno: 'Uno', mega: 'Mega', nano: 'Nano' })[part.type.split('-').at(-1)] + ' · ' + part.id);
