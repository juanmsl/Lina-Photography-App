import { createContext, useContext } from 'react';

import type { GridZoom } from '../../shared/api';

/** "Zoom de cuadrícula": the size of the photo cards, shared by every grid (App owns it and saves it). */
export const GridZoomContext = createContext<{ zoom: GridZoom; setZoom: (zoom: GridZoom) => void }>({
  zoom: 'medium',
  setZoom: () => undefined,
});

export const useGridZoom = () => useContext(GridZoomContext);
