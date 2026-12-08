import React from 'react';
import type { ProjectDomain } from '../types/cad.ts';

export interface CatalogElementDef {
  key: string;
  label: string;
  domain: ProjectDomain;
  category: string;
  defaultWidth: number;
  defaultHeight: number;
  type: 'component' | 'door' | 'window' | 'boss' | 'cutout';
  metadata?: {
    brand?: string;
    category?: string;
    material?: string;
    tolerance?: string;
    partNumber?: string;
  };
}

export const CAD_ELEMENT_CATALOG: CatalogElementDef[] = [
  // Floorplan Elements (matching Nestify reference catalog)
  { key: 'office_chair', label: 'Office Chair', domain: 'floorplan', category: 'Seating', defaultWidth: 52, defaultHeight: 52, type: 'component', metadata: { category: 'Office' } },
  { key: 'bar_stool', label: 'Bar Stool', domain: 'floorplan', category: 'Seating', defaultWidth: 44, defaultHeight: 38, type: 'component', metadata: { category: 'Kitchen Diner' } },
  { key: 'dining_chair', label: 'Dinning Chair', domain: 'floorplan', category: 'Seating', defaultWidth: 42, defaultHeight: 44, type: 'component', metadata: { category: 'Kitchen Diner' } },
  { key: 'wing_chair', label: 'Wing Chair', domain: 'floorplan', category: 'Seating', defaultWidth: 82, defaultHeight: 96, type: 'component', metadata: { category: 'Living' } },
  { key: 'sink_cornered', label: 'Sink Cornered', domain: 'floorplan', category: 'Fixtures', defaultWidth: 70, defaultHeight: 48, type: 'component', metadata: { category: 'Kitchen Diner' } },
  { key: 'sink_rounded', label: 'Sink Rounded', domain: 'floorplan', category: 'Fixtures', defaultWidth: 76, defaultHeight: 42, type: 'component', metadata: { category: 'Bathroom' } },
  { key: 'toilet', label: 'Toilet', domain: 'floorplan', category: 'Fixtures', defaultWidth: 40, defaultHeight: 66, type: 'component', metadata: { category: 'Bathroom' } },
  { key: 'shower', label: 'Shower', domain: 'floorplan', category: 'Fixtures', defaultWidth: 90, defaultHeight: 90, type: 'component', metadata: { category: 'Bathroom' } },
  { key: 'bathtub_cornered', label: 'Bathtub Cornered', domain: 'floorplan', category: 'Fixtures', defaultWidth: 160, defaultHeight: 75, type: 'component', metadata: { category: 'Bathroom' } },
  { key: 'bathtub_rounded', label: 'Bathtub Rounded', domain: 'floorplan', category: 'Fixtures', defaultWidth: 160, defaultHeight: 75, type: 'component', metadata: { category: 'Bathroom' } },
  { key: 'carpet', label: 'Carpet', domain: 'floorplan', category: 'Decor', defaultWidth: 120, defaultHeight: 120, type: 'component', metadata: { brand: 'Flor Rugs', category: 'Kitchen Diner' } },
  { key: 'round_table', label: 'Round Table', domain: 'floorplan', category: 'Tables', defaultWidth: 95, defaultHeight: 95, type: 'component', metadata: { category: 'Dining' } },
  { key: 'desk', label: 'Desk', domain: 'floorplan', category: 'Tables', defaultWidth: 160, defaultHeight: 80, type: 'component', metadata: { category: 'Office' } },
  { key: 'bed', label: 'Bed', domain: 'floorplan', category: 'Bedroom', defaultWidth: 140, defaultHeight: 200, type: 'component', metadata: { category: 'Sleeping Room' } },
  { key: 'dining_table', label: 'Dining Table', domain: 'floorplan', category: 'Tables', defaultWidth: 140, defaultHeight: 90, type: 'component', metadata: { category: 'Kitchen Diner' } },
  { key: 'sofa', label: 'Sofa', domain: 'floorplan', category: 'Seating', defaultWidth: 210, defaultHeight: 85, type: 'component', metadata: { category: 'Living' } },
  { key: 'cupboard', label: 'Cupboard', domain: 'floorplan', category: 'Storage', defaultWidth: 200, defaultHeight: 66, type: 'component', metadata: { category: 'Storage' } },
  { key: 'fridge', label: 'Fridge', domain: 'floorplan', category: 'Appliances', defaultWidth: 60, defaultHeight: 60, type: 'component', metadata: { category: 'Kitchen Diner' } },
  { key: 'stove', label: 'Stove', domain: 'floorplan', category: 'Appliances', defaultWidth: 65, defaultHeight: 60, type: 'component', metadata: { category: 'Kitchen Diner' } },
  { key: 'door_90', label: 'Door 90 cm', domain: 'floorplan', category: 'Architectural', defaultWidth: 90, defaultHeight: 90, type: 'door', metadata: { category: 'Doors', tolerance: '90 cm' } },

  // Electronics Enclosure Elements
  { key: 'pcb_outline', label: 'PCB Carrier', domain: 'enclosure', category: 'Board', defaultWidth: 100, defaultHeight: 68, type: 'component', metadata: { category: 'PCB', material: 'FR4 1.6mm' } },
  { key: 'standoff_m3', label: 'M3 Standoff', domain: 'enclosure', category: 'Fasteners', defaultWidth: 6, defaultHeight: 6, type: 'boss', metadata: { partNumber: 'M3x0.5', tolerance: '±0.05 mm' } },
  { key: 'usb_c', label: 'USB-C Cutout', domain: 'enclosure', category: 'I/O Ports', defaultWidth: 10.5, defaultHeight: 4.5, type: 'cutout', metadata: { partNumber: 'USB-C-16P', tolerance: '±0.05 mm' } },
  { key: 'rj45', label: 'RJ45 Port', domain: 'enclosure', category: 'I/O Ports', defaultWidth: 16.5, defaultHeight: 14, type: 'cutout', metadata: { category: 'Ethernet', tolerance: '±0.10 mm' } },
  { key: 'hdmi', label: 'HDMI Cutout', domain: 'enclosure', category: 'I/O Ports', defaultWidth: 15, defaultHeight: 5.5, type: 'cutout', metadata: { category: 'Display I/O', tolerance: '±0.05 mm' } },
  { key: 'dc_jack', label: 'DC Barrel Ø8.2', domain: 'enclosure', category: 'Power', defaultWidth: 8.2, defaultHeight: 8.2, type: 'cutout', metadata: { category: 'Power Jack', tolerance: '±0.05 mm' } },
  { key: 'oled_bezel', label: 'OLED Bezel', domain: 'enclosure', category: 'Display', defaultWidth: 34, defaultHeight: 22, type: 'cutout', metadata: { category: '0.96" OLED', tolerance: '±0.08 mm' } },
  { key: 'fan_grille', label: 'Vent Grille', domain: 'enclosure', category: 'Thermal', defaultWidth: 28, defaultHeight: 34, type: 'cutout', metadata: { category: 'Airflow' } },
  { key: 'heatsink', label: 'Heatsink Slots', domain: 'enclosure', category: 'Thermal', defaultWidth: 42, defaultHeight: 16, type: 'cutout', metadata: { category: 'Cooling' } },
  { key: 'tactile_switch', label: 'Tactile Button', domain: 'enclosure', category: 'Controls', defaultWidth: 6.5, defaultHeight: 6.5, type: 'cutout', metadata: { category: 'Switch Ø6mm' } },
  { key: 'din_clip', label: 'DIN Rail Clip', domain: 'enclosure', category: 'Mounting', defaultWidth: 35, defaultHeight: 14, type: 'component', metadata: { category: '35mm DIN' } },
  { key: 'screw_boss', label: 'Corner Boss', domain: 'enclosure', category: 'Fasteners', defaultWidth: 8, defaultHeight: 8, type: 'boss', metadata: { partNumber: 'M2.5 Boss' } },
];

export const ElementWireframeSvg: React.FC<{
  elementKey: string;
  className?: string;
}> = ({ elementKey, className = 'w-11 h-11' }) => {
  const stroke = '#27272A';
  switch (elementKey) {
    case 'office_chair':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="16" y="16" width="32" height="30" rx="6" stroke={stroke} strokeWidth="1.5" />
          <path d="M12 22V40M52 22V40" stroke={stroke} strokeWidth="2.5" strokeLinecap="round" />
          <path d="M22 14C26 11 38 11 42 14" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
          <circle cx="20" cy="14" r="2" stroke={stroke} strokeWidth="1.2" />
          <circle cx="44" cy="14" r="2" stroke={stroke} strokeWidth="1.2" />
          <circle cx="20" cy="49" r="2" stroke={stroke} strokeWidth="1.2" />
          <circle cx="44" cy="49" r="2" stroke={stroke} strokeWidth="1.2" />
          <circle cx="32" cy="51" r="2" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'bar_stool':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="16" y="18" width="32" height="28" rx="9" stroke={stroke} strokeWidth="1.5" />
          <path d="M18 16C24 12 40 12 46 16" stroke={stroke} strokeWidth="1.4" strokeLinecap="round" />
        </svg>
      );
    case 'dining_chair':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="19" y="14" width="26" height="34" rx="2" stroke={stroke} strokeWidth="1.5" />
          <line x1="19" y1="22" x2="45" y2="22" stroke={stroke} strokeWidth="1.3" />
        </svg>
      );
    case 'wing_chair':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="16" y="12" width="32" height="40" rx="3" stroke={stroke} strokeWidth="1.5" />
          <rect x="21" y="14" width="22" height="10" rx="2" stroke={stroke} strokeWidth="1.2" />
          <line x1="16" y1="24" x2="21" y2="24" stroke={stroke} strokeWidth="1.2" />
          <line x1="43" y1="24" x2="48" y2="24" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'sink_cornered':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="8" y="18" width="48" height="28" rx="2" stroke={stroke} strokeWidth="1.5" />
          <rect x="13" y="23" width="17" height="18" rx="2" stroke={stroke} strokeWidth="1.2" />
          <rect x="34" y="23" width="17" height="18" rx="2" stroke={stroke} strokeWidth="1.2" />
          <circle cx="21.5" cy="32" r="2" stroke={stroke} strokeWidth="1.2" />
          <circle cx="42.5" cy="32" r="2" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'sink_rounded':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="8" y="18" width="48" height="28" rx="14" stroke={stroke} strokeWidth="1.5" />
          <ellipse cx="22" cy="32" rx="9" ry="8" stroke={stroke} strokeWidth="1.2" />
          <ellipse cx="42" cy="32" rx="9" ry="8" stroke={stroke} strokeWidth="1.2" />
          <circle cx="32" cy="24" r="1.8" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'toilet':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="20" y="11" width="24" height="12" rx="2" stroke={stroke} strokeWidth="1.5" />
          <path d="M21 23H43V37C43 46 38 52 32 52C26 52 21 46 21 37V23Z" stroke={stroke} strokeWidth="1.5" />
          <ellipse cx="32" cy="37" rx="7" ry="10" stroke={stroke} strokeWidth="1.1" />
        </svg>
      );
    case 'shower':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="12" y="14" width="40" height="36" stroke={stroke} strokeWidth="1.5" />
          <rect x="16" y="18" width="32" height="28" stroke={stroke} strokeWidth="1.1" />
          <circle cx="32" cy="32" r="2.2" stroke={stroke} strokeWidth="1.2" />
          <line x1="16" y1="18" x2="29" y2="29" stroke={stroke} strokeWidth="0.9" strokeDasharray="2 2" />
        </svg>
      );
    case 'bathtub_cornered':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="8" y="18" width="48" height="28" rx="2" stroke={stroke} strokeWidth="1.5" />
          <rect x="12" y="22" width="40" height="20" rx="6" stroke={stroke} strokeWidth="1.2" />
          <circle cx="46" cy="32" r="2" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'bathtub_rounded':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="8" y="18" width="48" height="28" rx="14" stroke={stroke} strokeWidth="1.5" />
          <rect x="12" y="22" width="40" height="20" rx="10" stroke={stroke} strokeWidth="1.2" />
          <circle cx="46" cy="32" r="2" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'carpet':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M16 14V50H48V14" stroke={stroke} strokeWidth="1.5" />
          <line x1="16" y1="53" x2="48" y2="53" stroke={stroke} strokeWidth="1.2" strokeDasharray="2 2" />
        </svg>
      );
    case 'round_table':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <circle cx="32" cy="32" r="18" stroke={stroke} strokeWidth="1.5" />
          <circle cx="32" cy="32" r="14" stroke={stroke} strokeWidth="0.8" strokeDasharray="2 2" />
        </svg>
      );
    case 'desk':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="10" y="20" width="44" height="24" stroke={stroke} strokeWidth="1.5" />
          <line x1="16" y1="24" x2="48" y2="24" stroke={stroke} strokeWidth="0.9" strokeDasharray="3 2" />
        </svg>
      );
    case 'bed':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="14" y="10" width="36" height="44" rx="2" stroke={stroke} strokeWidth="1.5" />
          <rect x="18" y="13" width="12" height="8" rx="1.5" stroke={stroke} strokeWidth="1.2" />
          <rect x="34" y="13" width="12" height="8" rx="1.5" stroke={stroke} strokeWidth="1.2" />
          <line x1="14" y1="27" x2="50" y2="27" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'dining_table':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="12" y="18" width="40" height="28" stroke={stroke} strokeWidth="1.5" />
        </svg>
      );
    case 'sofa':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="8" y="20" width="48" height="24" rx="2" stroke={stroke} strokeWidth="1.5" />
          <line x1="8" y1="26" x2="56" y2="26" stroke={stroke} strokeWidth="1.2" />
          <line x1="24" y1="26" x2="24" y2="44" stroke={stroke} strokeWidth="1.2" />
          <line x1="40" y1="26" x2="40" y2="44" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'cupboard':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="10" y="20" width="44" height="24" stroke={stroke} strokeWidth="1.5" />
          <path d="M24 44A10 10 0 0 1 14 54" stroke={stroke} strokeWidth="1" />
          <path d="M40 44A10 10 0 0 0 50 54" stroke={stroke} strokeWidth="1" />
        </svg>
      );
    case 'fridge':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="16" y="16" width="32" height="32" stroke={stroke} strokeWidth="1.5" />
          <line x1="16" y1="23" x2="48" y2="23" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'stove':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="12" y="16" width="40" height="32" stroke={stroke} strokeWidth="1.5" />
          <circle cx="24" cy="26" r="4.5" stroke={stroke} strokeWidth="1.2" />
          <circle cx="40" cy="26" r="4.5" stroke={stroke} strokeWidth="1.2" />
          <circle cx="24" cy="39" r="3.5" stroke={stroke} strokeWidth="1.2" />
          <circle cx="40" cy="39" r="4.5" stroke={stroke} strokeWidth="1.2" />
        </svg>
      );
    case 'door_90':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <line x1="16" y1="48" x2="16" y2="16" stroke={stroke} strokeWidth="2" />
          <path d="M16 16A32 32 0 0 1 48 48" stroke={stroke} strokeWidth="1.2" />
          <line x1="14" y1="48" x2="48" y2="48" stroke={stroke} strokeWidth="1.2" strokeDasharray="3 2" />
        </svg>
      );

    // Electronics Enclosure Elements
    case 'pcb_outline':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="10" y="16" width="44" height="32" rx="2" stroke="#B08B57" strokeWidth="1.5" />
          <circle cx="15" cy="21" r="2" stroke="#B08B57" strokeWidth="1.2" />
          <circle cx="49" cy="21" r="2" stroke="#B08B57" strokeWidth="1.2" />
          <circle cx="15" cy="43" r="2" stroke="#B08B57" strokeWidth="1.2" />
          <circle cx="49" cy="43" r="2" stroke="#B08B57" strokeWidth="1.2" />
          <rect x="24" y="25" width="16" height="14" stroke={stroke} strokeWidth="1.1" />
        </svg>
      );
    case 'standoff_m3':
    case 'screw_boss':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <circle cx="32" cy="32" r="14" stroke={stroke} strokeWidth="1.5" />
          <circle cx="32" cy="32" r="6" stroke="#B08B57" strokeWidth="1.5" />
          <line x1="14" y1="32" x2="50" y2="32" stroke={stroke} strokeWidth="0.8" strokeDasharray="2 2" />
          <line x1="32" y1="14" x2="32" y2="50" stroke={stroke} strokeWidth="0.8" strokeDasharray="2 2" />
        </svg>
      );
    case 'usb_c':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="12" y="24" width="40" height="16" rx="8" stroke={stroke} strokeWidth="1.6" />
          <line x1="20" y1="32" x2="44" y2="32" stroke="#B08B57" strokeWidth="2" />
        </svg>
      );
    case 'rj45':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="14" y="16" width="36" height="32" rx="2" stroke={stroke} strokeWidth="1.5" />
          <path d="M24 16V12H40V16" stroke={stroke} strokeWidth="1.3" />
          <line x1="21" y1="42" x2="43" y2="42" stroke="#B08B57" strokeWidth="1.5" />
        </svg>
      );
    case 'hdmi':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M12 24H52V36L46 42H18L12 36V24Z" stroke={stroke} strokeWidth="1.6" />
          <line x1="20" y1="31" x2="44" y2="31" stroke="#B08B57" strokeWidth="1.6" />
        </svg>
      );
    case 'dc_jack':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <circle cx="32" cy="32" r="14" stroke={stroke} strokeWidth="1.5" />
          <circle cx="32" cy="32" r="4" fill={stroke} />
        </svg>
      );
    case 'oled_bezel':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="10" y="18" width="44" height="28" rx="2" stroke={stroke} strokeWidth="1.5" />
          <rect x="15" y="23" width="34" height="18" stroke="#B08B57" strokeWidth="1.2" />
        </svg>
      );
    case 'fan_grille':
    case 'heatsink':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="14" y="16" width="36" height="32" rx="2" stroke={stroke} strokeWidth="1.4" />
          <line x1="20" y1="23" x2="44" y2="23" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <line x1="20" y1="29" x2="44" y2="29" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <line x1="20" y1="35" x2="44" y2="35" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
          <line x1="20" y1="41" x2="44" y2="41" stroke={stroke} strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'tactile_switch':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="18" y="18" width="28" height="28" rx="3" stroke={stroke} strokeWidth="1.5" />
          <circle cx="32" cy="32" r="7" stroke="#B08B57" strokeWidth="1.5" />
        </svg>
      );
    case 'din_clip':
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <path d="M10 26H18V20H46V26H54V38H46V44H18V38H10V26Z" stroke={stroke} strokeWidth="1.5" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 64 64" fill="none" className={className}>
          <rect x="14" y="16" width="36" height="32" rx="2" stroke={stroke} strokeWidth="1.5" />
        </svg>
      );
  }
};
