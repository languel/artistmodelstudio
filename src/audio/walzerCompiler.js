// Executed inside the HTML board's existing opaque-origin sandbox.
import { evaluate, compileProgram, compileWithPacks } from 'walzerjs';

export async function compile(source, cps) {
  const { result, program } = await compileWithPacks(() => {
    const program = evaluate(source);
    program.cps = cps;
    const result = compileProgram(program);
    return { program, result, needs: result.needs, needsMaps: result.needsMaps };
  });
  const { score, sources, deferred, warnings, locations } = result;
  return { score, sources, deferred, locations, warnings: [...program.warnings, ...warnings] };
}
