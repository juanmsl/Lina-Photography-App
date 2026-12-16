import { Button } from 'polpo/components';
import { LuMoon, LuSun } from 'react-icons/lu';

import { toggleTheme, useTheme } from '../theme';

/** Figma "Cambiar tema", the last control of every title bar: the sun turns the light on, the moon turns it off. */
export const ThemeButton = () => {
  const light = useTheme() === 'light';
  const label = light ? 'Apagar la luz' : 'Encender la luz';

  return (
    <Button
      color='primary'
      variant='outlined'
      size='small'
      forIcon
      aria-label={label}
      title={label}
      aria-pressed={light}
      onClick={() => void toggleTheme()}
    >
      {light ? <LuMoon /> : <LuSun />}
    </Button>
  );
};
