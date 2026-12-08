import type { CadDocument } from '../../types/cad.ts';

export function createFloorplanDocument(variant: 'blank' | 'apartment' = 'apartment'): CadDocument {
  if (variant === 'blank') {
    return {
      domain: 'floorplan',
      unit: 'cm',
      gridSize: 20,
      activeView: 'top',
      overallDims: {
        width: 800,
        depth: 650,
        height: 280,
        wallThickness: 12,
        tolerance: '±1.0 cm',
        material: 'Reinforced Concrete & Drywall',
      },
      layers: [
        { id: 'layer-walls', name: 'Walls', visible: true, locked: false, color: '#374151' },
        { id: 'layer-doors', name: 'Doors & Windows', visible: true, locked: false, color: '#1F2937' },
        { id: 'layer-furniture', name: 'Elements & Furniture', visible: true, locked: false, color: '#4B5563' },
        { id: 'layer-labels', name: 'Room Labels', visible: true, locked: false, color: '#18181B' },
        { id: 'layer-dims', name: 'Dimensions', visible: true, locked: false, color: '#B08B57' },
      ],
      entities: [],
      pendingQuestions: [],
    };
  }

  return {
    domain: 'floorplan',
    unit: 'cm',
    gridSize: 20,
    activeView: 'top',
    overallDims: {
      width: 800.88,
      depth: 620,
      height: 280,
      wallThickness: 14,
      tolerance: '±0.5 cm',
      material: 'Plastered Masonry & Timber',
    },
    layers: [
      { id: 'layer-walls', name: 'Walls', visible: true, locked: false, color: '#374151' },
      { id: 'layer-doors', name: 'Doors & Windows', visible: true, locked: false, color: '#1F2937' },
      { id: 'layer-furniture', name: 'Elements & Furniture', visible: true, locked: false, color: '#4B5563' },
      { id: 'layer-labels', name: 'Room Labels', visible: true, locked: false, color: '#18181B' },
      { id: 'layer-dims', name: 'Dimensions', visible: true, locked: false, color: '#B08B57' },
    ],
    entities: [
      // Outer perimeter walls (centered around 0,0 to ~800x620)
      { id: 'w-top', layerId: 'layer-walls', view: 'top', type: 'wall', name: 'North Wall', x: 140, y: 0, width: 520, height: 14, rotation: 0, points: [{ x: 140, y: 0 }, { x: 660, y: 0 }], thickness: 14, extrusionHeight: 280 },
      { id: 'w-right', layerId: 'layer-walls', view: 'top', type: 'wall', name: 'East Wall', x: 660, y: 0, width: 14, height: 600, rotation: 0, points: [{ x: 660, y: 0 }, { x: 660, y: 600 }], thickness: 14, extrusionHeight: 280 },
      { id: 'w-bottom', layerId: 'layer-walls', view: 'top', type: 'wall', name: 'South Wall', x: 140, y: 600, width: 520, height: 14, rotation: 0, points: [{ x: 140, y: 600 }, { x: 660, y: 600 }], thickness: 14, extrusionHeight: 280 },
      { id: 'w-left-upper', layerId: 'layer-walls', view: 'top', type: 'wall', name: 'West Wall Upper', x: 140, y: 0, width: 14, height: 600, rotation: 0, points: [{ x: 140, y: 0 }, { x: 140, y: 600 }], thickness: 14, extrusionHeight: 280 },
      // Balcony projection
      { id: 'w-balc-top', layerId: 'layer-walls', view: 'top', type: 'wall', name: 'Balcony North', x: 0, y: 240, width: 140, height: 12, rotation: 0, points: [{ x: 0, y: 240 }, { x: 140, y: 240 }], thickness: 12, extrusionHeight: 110 },
      { id: 'w-balc-left', layerId: 'layer-walls', view: 'top', type: 'wall', name: 'Balcony West', x: 0, y: 240, width: 12, height: 220, rotation: 0, points: [{ x: 0, y: 240 }, { x: 0, y: 460 }], thickness: 12, extrusionHeight: 110 },
      { id: 'w-balc-bot', layerId: 'layer-walls', view: 'top', type: 'wall', name: 'Balcony South', x: 0, y: 460, width: 140, height: 12, rotation: 0, points: [{ x: 0, y: 460 }, { x: 140, y: 460 }], thickness: 12, extrusionHeight: 110 },
      // Interior partitions
      { id: 'w-office-bot', layerId: 'layer-walls', view: 'top', type: 'wall', name: 'Office Partition', x: 140, y: 205, width: 320, height: 12, rotation: 0, points: [{ x: 140, y: 205 }, { x: 460, y: 205 }], thickness: 12, extrusionHeight: 280 },
      { id: 'w-office-right', layerId: 'layer-walls', view: 'top', type: 'wall', name: 'Center Spine Wall', x: 460, y: 0, width: 12, height: 600, rotation: 0, points: [{ x: 460, y: 0 }, { x: 460, y: 600 }], thickness: 12, extrusionHeight: 280 },
      { id: 'w-bath-top', layerId: 'layer-walls', view: 'top', type: 'wall', name: 'Bathroom North', x: 460, y: 365, width: 200, height: 12, rotation: 0, points: [{ x: 460, y: 365 }, { x: 660, y: 365 }], thickness: 12, extrusionHeight: 280 },

      // Doors
      { id: 'door-office', layerId: 'layer-doors', view: 'top', type: 'door', name: 'Office Door (90 cm)', x: 300, y: 205, width: 72, height: 72, rotation: 270, metadata: { category: 'Doors', tolerance: '90 cm' } },
      { id: 'door-bed', layerId: 'layer-doors', view: 'top', type: 'door', name: 'Bedroom Door (90 cm)', x: 472, y: 265, width: 72, height: 72, rotation: 270, metadata: { category: 'Doors', tolerance: '90 cm' } },
      { id: 'door-bath', layerId: 'layer-doors', view: 'top', type: 'door', name: 'Bathroom Door (90 cm)', x: 472, y: 372, width: 72, height: 72, rotation: 0, metadata: { category: 'Doors', tolerance: '90 cm' } },
      { id: 'door-entrance', layerId: 'layer-doors', view: 'top', type: 'door', name: 'Entrance Door', x: 455, y: 280, width: 68, height: 68, rotation: 90, metadata: { category: 'Doors' } },

      // Elements & Furniture
      { id: 'el-desk-top', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'desk', name: 'Desk', x: 208, y: 18, width: 118, height: 56, rotation: 0, metadata: { brand: 'Studio Oak', category: 'Office' } },
      { id: 'el-desk-side', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'desk', name: 'Side Desk', x: 156, y: 30, width: 46, height: 146, rotation: 0, metadata: { category: 'Office' } },
      { id: 'el-office-chair', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'office_chair', name: 'Office Chair', x: 236, y: 84, width: 48, height: 48, rotation: 35, metadata: { category: 'Office' } },
      { id: 'el-cupboard', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'cupboard', name: 'Cupboard', x: 398, y: 28, width: 52, height: 146, rotation: 0, metadata: { category: 'Office' } },

      { id: 'el-bed', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'bed', name: 'Double Bed', x: 476, y: 18, width: 108, height: 162, rotation: 0, metadata: { category: 'Sleeping Room' } },

      { id: 'el-sofa', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'sofa', name: 'Sectional Sofa', x: 158, y: 396, width: 54, height: 175, rotation: 0, metadata: { category: 'Kitchen Diner' } },
      { id: 'el-carpet', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'carpet', name: 'Carpet', x: 266, y: 282, width: 106.5, height: 106.5, rotation: 90, textureId: 'fabric', metadata: { brand: 'Flor Rugs', category: 'Kitchen Diner', material: 'Woven Cotton Fabric' } },
      { id: 'el-dining-table', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'dining_table', name: 'Dining Table', x: 352, y: 406, width: 96, height: 64, rotation: 0, metadata: { category: 'Kitchen Diner' } },
      { id: 'el-dchair-1', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'dining_chair', name: 'Dinning Chair', x: 364, y: 364, width: 28, height: 30, rotation: 180, metadata: { category: 'Kitchen Diner' } },
      { id: 'el-dchair-2', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'dining_chair', name: 'Dinning Chair', x: 408, y: 364, width: 28, height: 30, rotation: 180, metadata: { category: 'Kitchen Diner' } },
      { id: 'el-dchair-3', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'dining_chair', name: 'Dinning Chair', x: 308, y: 422, width: 30, height: 28, rotation: 90, metadata: { category: 'Kitchen Diner' } },

      { id: 'el-fridge', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'fridge', name: 'Fridge', x: 294, y: 546, width: 46, height: 46, rotation: 0, metadata: { category: 'Kitchen Diner' } },
      { id: 'el-stove', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'stove', name: 'Cooktop', x: 356, y: 546, width: 52, height: 46, rotation: 0, metadata: { category: 'Kitchen Diner' } },
      { id: 'el-ksink', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'sink_cornered', name: 'Sink Cornered', x: 408, y: 546, width: 48, height: 46, rotation: 0, metadata: { category: 'Kitchen Diner' } },

      { id: 'el-balc-chair', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'wing_chair', name: 'Wing Chair', x: 68, y: 344, width: 52, height: 58, rotation: 25, metadata: { category: 'Balcony' } },
      { id: 'el-balc-stool', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'bar_stool', name: 'Bar Stool', x: 52, y: 408, width: 44, height: 36, rotation: 25, metadata: { category: 'Balcony' } },

      { id: 'el-bsink', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'sink_rounded', name: 'Sink Rounded', x: 562, y: 382, width: 76, height: 34, rotation: 0, metadata: { category: 'Bathroom' } },
      { id: 'el-shower', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'shower', name: 'Shower', x: 474, y: 516, width: 74, height: 74, rotation: 0, metadata: { category: 'Bathroom' } },
      { id: 'el-bathtub', layerId: 'layer-furniture', view: 'top', type: 'component', componentKey: 'bathtub_rounded', name: 'Bathtub Rounded', x: 586, y: 516, width: 66, height: 74, rotation: 0, metadata: { category: 'Bathroom' } },

      // Labels
      { id: 'lbl-office', layerId: 'layer-labels', view: 'top', type: 'text', name: 'OFFICE', x: 294, y: 98, width: 65, height: 28, rotation: 0, text: 'OFFICE', subtext: '11 sq m' },
      { id: 'lbl-sleep', layerId: 'layer-labels', view: 'top', type: 'text', name: 'SLEEPING ROOM', x: 584, y: 120, width: 85, height: 28, rotation: 0, text: 'SLEEPING ROOM', subtext: '12.1 sq m' },
      { id: 'lbl-kitchen', layerId: 'layer-labels', view: 'top', type: 'text', name: 'KITCHEN DINER', x: 274, y: 394, width: 92, height: 28, rotation: 0, text: 'KITCHEN DINER', subtext: '22 sq m' },
      { id: 'lbl-balcony', layerId: 'layer-labels', view: 'top', type: 'text', name: 'BALCONY', x: 38, y: 332, width: 65, height: 28, rotation: 0, text: 'BALCONY', subtext: '6.6 sq m' },
      { id: 'lbl-entrance', layerId: 'layer-labels', view: 'top', type: 'text', name: 'ENTRANCE', x: 528, y: 300, width: 70, height: 28, rotation: 0, text: 'ENTRANCE', subtext: '3 sq m' },
      { id: 'lbl-bathroom', layerId: 'layer-labels', view: 'top', type: 'text', name: 'BATHROOM', x: 572, y: 472, width: 72, height: 28, rotation: 0, text: 'BATHROOM', subtext: '10.8 sq m' },
    ],
    pendingQuestions: [],
  };
}

export function createEnclosureDocument(variant: 'blank' | 'iot_case' = 'iot_case'): CadDocument {
  if (variant === 'blank') {
    return {
      domain: 'enclosure',
      unit: 'mm',
      gridSize: 10,
      activeView: 'all',
      overallDims: {
        width: 120,
        depth: 80,
        height: 36,
        wallThickness: 2.5,
        tolerance: '±0.10 mm',
        material: 'Aluminum 6061-T6',
      },
      layers: [
        { id: 'layer-shell', name: 'Outer Shell', visible: true, locked: false, color: '#1F2937' },
        { id: 'layer-pcb', name: 'PCB & Standoffs', visible: true, locked: false, color: '#B08B57' },
        { id: 'layer-cutouts', name: 'I/O Cutouts & Vents', visible: true, locked: false, color: '#8C6A3B' },
        { id: 'layer-dims', name: 'Engineering Dimensions', visible: true, locked: false, color: '#4B5563' },
      ],
      entities: [],
      pendingQuestions: [],
    };
  }

  return {
    domain: 'enclosure',
    unit: 'mm',
    gridSize: 10,
    activeView: 'all',
    overallDims: {
      width: 124,
      depth: 84,
      height: 36,
      wallThickness: 2.5,
      tolerance: '±0.10 mm',
      material: 'Anodized Aluminum 6061-T6',
    },
    layers: [
      { id: 'layer-shell', name: 'Outer Shell', visible: true, locked: false, color: '#1F2937' },
      { id: 'layer-pcb', name: 'PCB & Standoffs', visible: true, locked: false, color: '#B08B57' },
      { id: 'layer-cutouts', name: 'I/O Cutouts & Vents', visible: true, locked: false, color: '#8C6A3B' },
      { id: 'layer-dims', name: 'Engineering Dimensions', visible: true, locked: false, color: '#4B5563' },
    ],
    entities: [
      // TOP VIEW (XY: 124 x 84 mm)
      { id: 'enc-top-outer', layerId: 'layer-shell', view: 'top', type: 'rect', name: 'Enclosure Outer Profile', x: 0, y: 0, width: 124, height: 84, rotation: 0, radius: 4, thickness: 2.5, extrusionHeight: 36, textureId: 'aluminum', metadata: { material: 'Aluminum 6061-T6', tolerance: '±0.10 mm' } },
      { id: 'enc-top-inner', layerId: 'layer-shell', view: 'top', type: 'rect', name: 'Inner Cavity Wall', x: 2.5, y: 2.5, width: 119, height: 79, rotation: 0, radius: 2.5, extrusionHeight: 33.5 },
      { id: 'enc-top-pcb', layerId: 'layer-pcb', view: 'top', type: 'component', componentKey: 'pcb_outline', name: 'Main Carrier PCB', x: 6, y: 6, width: 112, height: 72, rotation: 0, metadata: { category: 'PCB', material: 'FR4 1.6mm' } },
      { id: 'enc-top-oled', layerId: 'layer-cutouts', view: 'top', type: 'component', componentKey: 'oled_bezel', name: '0.96" OLED Bezel Cutout', x: 42, y: 22, width: 34, height: 22, rotation: 0, metadata: { category: 'Display Cutout', tolerance: '±0.08 mm' } },
      { id: 'enc-top-vent', layerId: 'layer-cutouts', view: 'top', type: 'component', componentKey: 'fan_grille', name: 'Thermal Vent Grille', x: 84, y: 22, width: 28, height: 38, rotation: 0, metadata: { category: 'Thermal' } },
      { id: 'enc-top-boss-1', layerId: 'layer-pcb', view: 'top', type: 'boss', name: 'M3 Standoff NW', x: 8, y: 8, width: 6, height: 6, rotation: 0, radius: 3, metadata: { partNumber: 'M3x0.5-6mm' } },
      { id: 'enc-top-boss-2', layerId: 'layer-pcb', view: 'top', type: 'boss', name: 'M3 Standoff NE', x: 110, y: 8, width: 6, height: 6, rotation: 0, radius: 3, metadata: { partNumber: 'M3x0.5-6mm' } },
      { id: 'enc-top-boss-3', layerId: 'layer-pcb', view: 'top', type: 'boss', name: 'M3 Standoff SW', x: 8, y: 70, width: 6, height: 6, rotation: 0, radius: 3, metadata: { partNumber: 'M3x0.5-6mm' } },
      { id: 'enc-top-boss-4', layerId: 'layer-pcb', view: 'top', type: 'boss', name: 'M3 Standoff SE', x: 110, y: 70, width: 6, height: 6, rotation: 0, radius: 3, metadata: { partNumber: 'M3x0.5-6mm' } },
      { id: 'enc-top-dim-w', layerId: 'layer-dims', view: 'top', type: 'dimension', name: 'Width 124 mm', x: 0, y: -12, width: 124, height: 8, rotation: 0, points: [{ x: 0, y: -10 }, { x: 124, y: -10 }], text: '124.00 mm' },
      { id: 'enc-top-dim-d', layerId: 'layer-dims', view: 'top', type: 'dimension', name: 'Depth 84 mm', x: -12, y: 0, width: 8, height: 84, rotation: 0, points: [{ x: -10, y: 0 }, { x: -10, y: 84 }], text: '84.00 mm' },

      // FRONT VIEW (XZ: 124 x 36 mm)
      { id: 'enc-front-shell', layerId: 'layer-shell', view: 'front', type: 'rect', name: 'Front Faceplate', x: 0, y: 0, width: 124, height: 36, rotation: 0, radius: 2 },
      { id: 'enc-front-usbc', layerId: 'layer-cutouts', view: 'front', type: 'component', componentKey: 'usb_c', name: 'USB-C Port Cutout', x: 20, y: 16, width: 10.5, height: 4.5, rotation: 0, metadata: { tolerance: '±0.05 mm', partNumber: 'USB-C-16P' } },
      { id: 'enc-front-rj45', layerId: 'layer-cutouts', view: 'front', type: 'component', componentKey: 'rj45', name: 'RJ45 Ethernet Cutout', x: 46, y: 11, width: 16.5, height: 14, rotation: 0, metadata: { tolerance: '±0.10 mm' } },
      { id: 'enc-front-dc', layerId: 'layer-cutouts', view: 'front', type: 'component', componentKey: 'dc_jack', name: '12V DC Barrel Ø8.2', x: 82, y: 14, width: 8.2, height: 8.2, rotation: 0, radius: 4.1, metadata: { tolerance: '±0.05 mm' } },
      { id: 'enc-front-dim-h', layerId: 'layer-dims', view: 'front', type: 'dimension', name: 'Height 36 mm', x: -12, y: 0, width: 8, height: 36, rotation: 0, points: [{ x: -10, y: 0 }, { x: -10, y: 36 }], text: '36.00 mm' },

      // SIDE VIEW (YZ: 84 x 36 mm)
      { id: 'enc-side-shell', layerId: 'layer-shell', view: 'side', type: 'rect', name: 'Right Side Panel', x: 0, y: 0, width: 84, height: 36, rotation: 0, radius: 2 },
      { id: 'enc-side-slots', layerId: 'layer-cutouts', view: 'side', type: 'component', componentKey: 'heatsink', name: 'Side Airflow Slots', x: 18, y: 10, width: 48, height: 16, rotation: 0, metadata: { category: 'Cooling' } },
      { id: 'enc-side-dim-d', layerId: 'layer-dims', view: 'side', type: 'dimension', name: 'Side Depth 84 mm', x: 0, y: -12, width: 84, height: 8, rotation: 0, points: [{ x: 0, y: -10 }, { x: 84, y: -10 }], text: '84.00 mm' },
    ],
    pendingQuestions: [
      {
        id: 'enc-q-usb',
        question: 'Apakah jarak pusat USB-C ke sisi kiri (25.25 mm) sudah sesuai dengan posisi board PCB Anda?',
        fieldKey: 'usb_c_offset',
        inputType: 'number',
        unit: 'mm',
        suggestedValue: '25.25',
        answered: false,
      },
      {
        id: 'enc-q-boss',
        question: 'Ukuran ulir standoff PCB internal yang digunakan?',
        fieldKey: 'standoff_thread',
        inputType: 'select',
        options: ['M2.5 (Ø3.2mm boss)', 'M3.0 (Ø4.0mm boss)', 'M2.0 Self-tapping'],
        suggestedValue: 'M3.0 (Ø4.0mm boss)',
        answered: false,
      },
    ],
  };
}
