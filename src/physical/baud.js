const rates = [300, 1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200, 230400, 250000, 500000, 1000000];

export const baudRates = current => rates.includes(current) ? rates : [...rates, current];
export const baudMenu = (current, change, disabled = false) => ({
  label: 'Baud rate', disabled, items: baudRates(current).map(rate => ({
    label: String(rate), active: current === rate, run: () => change(rate)
  }))
});
