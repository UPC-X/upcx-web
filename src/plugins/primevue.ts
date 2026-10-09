import { definePreset } from '@primeuix/themes';
import Aura from '@primeuix/themes/aura';

export const upcxTheme = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#fbf3f4',
      100: '#f6e4e7',
      200: '#efccd2',
      300: '#e3a5af',
      400: '#d16f80',
      500: '#a6192e',
      600: '#941426',
      700: '#7b1423',
      800: '#671521',
      900: '#57151f',
      950: '#360c16',
    },
    colorScheme: {
      light: {
        surface: {
          0: '#ffffff',
          50: '#f6f5f3',
          100: '#f0efec',
          200: '#e4e2dd',
          300: '#d2cec8',
          400: '#a9a39d',
          500: '#817a74',
          600: '#68635f',
          700: '#514d49',
          800: '#373431',
          900: '#1c1b1a',
          950: '#11100f',
        },
      },
    },
  },
});
