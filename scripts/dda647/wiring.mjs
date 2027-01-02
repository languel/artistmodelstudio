// Studio stores bends in diagram coordinates. Keep the digital runs above
// the Uno and the shared power rails below, with a gap around each label.
const headerX = {
  'GND.1':115.5, '5V':160, 'GND.2':169.5, A0:208,
  13:125, 12:134.5, 11:144, 10:153.5, 9:163, 8:173, 7:189, 6:198.5, 5:208, 2:236.5
};

export function route(diagram, week) {
  const parts = Object.fromEntries(diagram.parts.map(p=>[p.id,p]));
  const { pot, ldr, divider, sonar, btn, ring, tilt, servo, driver, motor, geared } = parts;

  function path(from, to, ...points) {
    const wire = diagram.connections.find(w=>w[0]===from && w[1]===to);
    if (!wire) throw Error('Missing connection ' + from + ' to ' + to);
    wire[3] = points.map(([x,y])=>({x,y}));
    if (from.startsWith('board:GND')) wire[2] = '#828891';
  }
  function fromUno(pin, to, y, ...bends) {
    path('board:' + pin, to, [headerX[pin],y], ...bends);
  }
  // Approach a load on its left edge, or drop onto a bottom pin.
  function side(pin, to, lane, column, y) {
    fromUno(pin, to, lane, [column,lane], [column,y]);
  }
  function bottom(pin, to, lane, x) {
    fromUno(pin, to, lane, [x,lane]);
  }

  for (const [suffix, pin, lane, column] of [
    ['',9,51,318], ['R',week===2 ? 9 : 13,week===2 ? 73 : 62,326],
    ['Y',12,78,330], ['G',week===2 ? 10 : 11,week===2 ? 60 : 92,319]
  ]) {
    const lamp = 'led' + suffix;
    const resistor = suffix ? 'r' + suffix : 'limit';
    if (!parts[lamp]) continue;
    const y = parts[lamp].top + 55;
    if (y===lane) fromUno(pin,resistor+':1',lane);
    else side(pin,resistor+':1',lane,column,y);
    path(resistor+':2',lamp+':A',[479,y]);
    fromUno('GND.1',lamp+':C',-29,[533,-29],[533,y],[489,y]);
  }
  if (pot) {
    const y = Math.max(306,pot.top + 91);
    bottom('5V','pot:VCC',y+22,pot.left+49);
    bottom('GND.2','pot:GND',y+11,pot.left+29);
    bottom('A0','pot:SIG',y,pot.left+39);
  }
  if (ldr) {
    const y = divider.top + 5.65;
    bottom('5V','ldr:1',y+38,ldr.left+10);
    path('ldr:2','divider:1',[ldr.left+19.5,y]);
    bottom('A0','divider:1',y+14,divider.left);
    bottom('GND.2','divider:2',y+26,divider.left+58.8);
  }
  if (btn) {
    const corner = btn.left - 23;
    side(2,'btn:1.l',week===2 ? 84 : 32,corner,btn.top+13);
    const y = week===2 ? 326 : week===14 ? 193 : 248;
    const bus = week===2 ? 357 : week===14 ? 390 : 403;
    fromUno('GND.2','btn:2.l',bus,[week===2 ? 306 : 350,bus],
      [week===2 ? 306 : 350,y],[corner+10,y],[corner+10,btn.top+32]);
  }
  if (sonar) {
    const y = sonar.top + 114;
    const x = sonar.left + 71.3;
    fromUno(7,'sonar:TRIG',week===4 ? 116 : 43,[293,week===4 ? 116 : 43],[293,y],[x+10,y]);
    fromUno(8,'sonar:ECHO',week===4 ? 104 : 19,[305,week===4 ? 104 : 19],[305,y+10],[x+20,y+10]);
    bottom('5V','sonar:VCC',y+30,x);
    bottom('GND.2','sonar:GND',y+20,x+30);
  }
  if (ring) {
    const y = ring.top+140, x = ring.left+38.358;
    const column = week===15 ? 338 : 310;
    fromUno('GND.2','ring:GND',310,[column,310],[column,y],[x,y]);
    fromUno('5V','ring:VCC',321,[column-11,321],[column-11,y+11],[x+9.602,y+11]);
    const right = ring.left + 132;
    fromUno(6,'ring:DIN',0,[right,0],[right,y+22],[x+19.203,y+22]);
  }
  if (tilt) {
    side('5V','tilt:VCC',430,498,tilt.top+27.8);
    side('GND.2','tilt:GND',419,487,tilt.top+18);
    side('A0','tilt:OUT',408,476,tilt.top+37.5);
  }
  if (servo) {
    const ground = week===12 || week===13 ? 'GND.1' : 'GND.2';
    side(ground,'servo:GND',ground==='GND.1' ? 24 : 310,338,servo.top+50);
    side('5V','servo:V+',321,327,servo.top+59.5);
    side(9,'servo:PWM',week===14 ? 7 : 45,316,servo.top+69);
  }
  if (driver) {
    side('5V','driver:VCC',311,348,98);
    side('5V','driver:VMOT',311,348,130);
    side('GND.1','driver:GND',-4,337,114);
    if (week===9) {
      side('5V','driver:ENA',311,348,146);
      side('5V','driver:ENB',311,348,226);
      for (let i=0; i<4; i++) {
        side(8+i,'driver:IN'+(1+i),51-11*i,292+11*i,162+16*i);
        const x = 540+12*i, y = 391-10*i;
        const [pin,dx] = [['A+',104.723],['A-',95.122],['B+',114.324],['B-',123.926]][i];
        path('driver:OUT'+(1+i),'motor:'+pin,[x,122+24*i],[x,y],[motor.left+dx,y]);
      }
    } else {
      side(5,'driver:ENA',51,292,146);
      side(7,'driver:IN1',40,303,162);
      side(8,'driver:IN2',29,314,178);
      for (const [i,pin] of ['+','-'].entries()) {
        const x = 545+i*11;
        path('driver:OUT'+(i+1),'motor:'+pin,[x,122+24*i],[x,motor.top+28+24*i]);
      }
      if (geared) {
        side(5,'driver:ENB',51,292,226);
        side(7,'driver:IN3',40,303,194);
        side(8,'driver:IN4',29,314,210);
        path('driver:OUT3','geared:+',[556,170],[556,298]);
        path('driver:OUT4','geared:-',[545,194],[545,322]);
      }
    }
  }
}
