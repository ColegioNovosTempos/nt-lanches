import { beforeEach, describe, expect, it } from 'vitest';
import { classifyPose, poseInstruction } from '@/lib/facePoses';
import { estimatePose } from '@/lib/faceEngine';
import { findFaceMatch, isEnrollmentSampleConsistent, readFaceProfiles, removeFaceProfile, saveFaceProfile } from '@/lib/faceProfiles';

function descriptor(firstValue: number) {
  return [firstValue, ...new Array<number>(127).fill(0)];
}

describe('cadastros faciais', () => {
  beforeEach(() => localStorage.clear());

  it('identifica a menor distância e rejeita rostos distantes ou ambíguos', () => {
    const profiles = { ana: [descriptor(0)], joao: [descriptor(0.6)] };
    expect(findFaceMatch(descriptor(0.1), profiles)).toBe('ana');
    expect(findFaceMatch(descriptor(0.3), profiles)).toBeNull();
    expect(findFaceMatch(descriptor(1.3), profiles)).toBeNull();
    expect(findFaceMatch([NaN], profiles)).toBeNull();
  });

  it('salva matrículas distintas mesmo com amostras próximas e recusa leituras ambíguas', () => {
    const ana = [descriptor(0), descriptor(0.1), descriptor(0.2)];
    const joao = [descriptor(0.4), descriptor(0.5), descriptor(0.6)];

    saveFaceProfile('ana', ana);
    saveFaceProfile('joao', joao);
    expect(readFaceProfiles()).toEqual({ ana, joao });
    expect(findFaceMatch(ana[0], readFaceProfiles())).toBe('ana');
    expect(findFaceMatch(joao[0], readFaceProfiles())).toBe('joao');
    expect(findFaceMatch(descriptor(0.3), readFaceProfiles())).toBeNull();

    removeFaceProfile('ana');
    expect(readFaceProfiles()).toEqual({ joao });
  });

  it('aceita variação entre capturas sem afrouxar o reconhecimento na retirada', () => {
    const front = descriptor(0);
    const variation = descriptor(0.56);
    expect(isEnrollmentSampleConsistent(variation, front)).toBe(true);
    expect(isEnrollmentSampleConsistent(descriptor(0.7), front)).toBe(false);
    expect(findFaceMatch(variation, { ana: [front] })).toBeNull();
    expect(() => saveFaceProfile('ana', [front, variation, descriptor(0.6)])).not.toThrow();
  });
});

describe('cadastro facial em vários ângulos (estilo Face ID)', () => {
  beforeEach(() => localStorage.clear());

  it('aceita de 3 a 5 ângulos e reconhece o rosto virado pelo ângulo mais próximo', () => {
    const front = descriptor(0);
    const left = [0, 0.45, ...new Array<number>(126).fill(0)];
    const right = [0, -0.45, ...new Array<number>(126).fill(0)];
    const up = [0, 0, 0.45, ...new Array<number>(125).fill(0)];
    const down = [0, 0, -0.45, ...new Array<number>(125).fill(0)];
    saveFaceProfile('ana', [front, left, right, up, down]);
    expect(readFaceProfiles().ana).toHaveLength(5);
    const turnedLeft = [0, 0.8, ...new Array<number>(126).fill(0)];
    expect(findFaceMatch(turnedLeft, readFaceProfiles())).toBe('ana');
    expect(() => saveFaceProfile('joao', [descriptor(1.5), descriptor(1.6)])).toThrow('incompletas');
  });
});

describe('classificação do ângulo da cabeça', () => {
  it('separa frente, lados, cima e baixo', () => {
    expect(classifyPose({ yaw: 0.05, pitch: 0.4 }, null)).toBe('front');
    expect(classifyPose({ yaw: -0.5, pitch: 0.4 }, 0.4)).toBe('right');
    expect(classifyPose({ yaw: 0.5, pitch: 0.4 }, 0.4)).toBe('left');
    expect(classifyPose({ yaw: 0, pitch: 0.32 }, 0.4)).toBe('up');
    expect(classifyPose({ yaw: 0, pitch: 0.48 }, 0.4)).toBe('down');
    expect(classifyPose({ yaw: 0.26, pitch: 0.4 }, 0.4)).toBeNull();
    expect(classifyPose({ yaw: 1.4, pitch: 0.4 }, 0.4)).toBeNull();
  });

  it('estima o giro pelo nariz em relação aos olhos', () => {
    const points = Array.from({ length: 68 }, () => ({ x: 100, y: 100 }));
    for (let i = 36; i < 42; i++) points[i] = { x: 80, y: 100 };
    for (let i = 42; i < 48; i++) points[i] = { x: 120, y: 100 };
    points[8] = { x: 100, y: 160 };
    points[30] = { x: 100, y: 130 };
    expect(estimatePose(points)).toEqual({ yaw: 0, pitch: 0.5 });
    points[30] = { x: 90, y: 130 };
    expect(estimatePose(points)?.yaw).toBeCloseTo(-0.5);
  });

  it('orienta a pessoa sobre os ângulos que faltam', () => {
    expect(poseInstruction({})).toContain('Olhe para a câmera');
    expect(poseInstruction({ front: [1] })).toContain('esquerda e para a direita');
    expect(poseInstruction({ front: [1], left: [1], right: [1] })).toContain('para cima e para baixo');
  });
});
