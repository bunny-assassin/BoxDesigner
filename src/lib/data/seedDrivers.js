// Seed driver dataset. Publicly-available T/S specs for common DIY drivers.
// Values are representative; always verify against the manufacturer datasheet
// before cutting wood. Used to bootstrap Firestore and as an offline fallback.

export const seedDrivers = [
  {
    name: 'RS270-4', manufacturer: 'Dayton Audio', size_inches: 10, type: 'subwoofer',
    fs: 22.7, qts: 0.358, qes: 0.385, qms: 5.64, vas: 111.4, xmax: 20.0, re: 3.5,
    le: 1.87, sd: 370.0, bl: 13.3, mms: 157.0, cms: 0.28, rms: 3.97, pe: 400,
    sensitivity: 83.4, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'UM18-22', manufacturer: 'Dayton Audio', size_inches: 18, type: 'subwoofer',
    fs: 18.5, qts: 0.53, qes: 0.55, qms: 12.4, vas: 205.0, xmax: 19.0, re: 2.9,
    le: 3.2, sd: 1210.0, bl: 17.4, mms: 434.0, cms: 0.17, rms: 4.1, pe: 800,
    sensitivity: 84.0, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'SA240-4', manufacturer: 'Dayton Audio', size_inches: 9.4, type: 'subwoofer',
    fs: 25.0, qts: 0.46, qes: 0.49, qms: 8.0, vas: 47.0, xmax: 15.0, re: 3.2,
    le: 1.6, sd: 289.0, bl: 12.0, mms: 128.0, cms: 0.31, rms: 3.5, pe: 250,
    sensitivity: 82.0, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'DCS385-4', manufacturer: 'Dayton Audio', size_inches: 15, type: 'subwoofer',
    fs: 23.8, qts: 0.61, qes: 0.63, qms: 9.0, vas: 106.0, xmax: 22.0, re: 3.4,
    le: 2.9, sd: 855.0, bl: 15.2, mms: 260.0, cms: 0.17, rms: 4.3, pe: 500,
    sensitivity: 85.0, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'RSS390HF-4', manufacturer: 'Dayton Audio', size_inches: 15, type: 'subwoofer',
    fs: 19.0, qts: 0.4, qes: 0.42, qms: 6.5, vas: 226.0, xmax: 24.0, re: 3.3,
    le: 2.4, sd: 855.0, bl: 18.5, mms: 310.0, cms: 0.22, rms: 5.7, pe: 800,
    sensitivity: 86.5, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'RSS265HO-4', manufacturer: 'Dayton Audio', size_inches: 10, type: 'subwoofer',
    fs: 26.0, qts: 0.46, qes: 0.48, qms: 6.9, vas: 46.0, xmax: 16.0, re: 3.4,
    le: 1.4, sd: 346.0, bl: 12.9, mms: 132.0, cms: 0.28, rms: 4.4, pe: 400,
    sensitivity: 84.0, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'RS180-8', manufacturer: 'Dayton Audio', size_inches: 7, type: 'midwoofer',
    fs: 37.0, qts: 0.36, qes: 0.39, qms: 3.6, vas: 23.7, xmax: 5.0, re: 6.6,
    le: 0.71, sd: 133.0, bl: 6.8, mms: 20.4, cms: 0.9, rms: 1.3, pe: 60,
    sensitivity: 87.0, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'RS225-8', manufacturer: 'Dayton Audio', size_inches: 8, type: 'midwoofer',
    fs: 28.0, qts: 0.33, qes: 0.36, qms: 3.9, vas: 46.0, xmax: 6.0, re: 6.4,
    le: 0.9, sd: 220.0, bl: 8.2, mms: 34.0, cms: 0.95, rms: 1.5, pe: 90,
    sensitivity: 88.0, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'DA175-8', manufacturer: 'Dayton Audio', size_inches: 6.5, type: 'midwoofer',
    fs: 43.0, qts: 0.4, qes: 0.44, qms: 4.5, vas: 14.0, xmax: 5.5, re: 5.9,
    le: 0.6, sd: 132.0, bl: 6.2, mms: 15.5, cms: 0.88, rms: 0.9, pe: 70,
    sensitivity: 86.0, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'SB34NRX75-6', manufacturer: 'SB Acoustics', size_inches: 13, type: 'subwoofer',
    fs: 20.0, qts: 0.31, qes: 0.32, qms: 8.9, vas: 155.0, xmax: 15.0, re: 3.6,
    le: 1.1, sd: 531.0, bl: 15.5, mms: 175.0, cms: 0.36, rms: 2.5, pe: 350,
    sensitivity: 88.0, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'SB29NRX75-6', manufacturer: 'SB Acoustics', size_inches: 10, type: 'subwoofer',
    fs: 22.0, qts: 0.34, qes: 0.35, qms: 9.5, vas: 84.0, xmax: 13.0, re: 3.5,
    le: 1.0, sd: 346.0, bl: 13.8, mms: 118.0, cms: 0.44, rms: 2.2, pe: 300,
    sensitivity: 87.0, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'SB17NRXC35-8', manufacturer: 'SB Acoustics', size_inches: 6.5, type: 'midwoofer',
    fs: 35.0, qts: 0.35, qes: 0.38, qms: 4.6, vas: 24.0, xmax: 6.0, re: 5.7,
    le: 0.5, sd: 137.0, bl: 6.4, mms: 15.0, cms: 1.0, rms: 0.8, pe: 60,
    sensitivity: 86.5, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'SB23NRXS45-8', manufacturer: 'SB Acoustics', size_inches: 8, type: 'midwoofer',
    fs: 26.0, qts: 0.38, qes: 0.41, qms: 4.9, vas: 55.0, xmax: 8.0, re: 5.8,
    le: 0.8, sd: 232.0, bl: 7.6, mms: 32.0, cms: 1.05, rms: 1.1, pe: 100,
    sensitivity: 87.5, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'Peerless SLS-830669', manufacturer: 'Peerless', size_inches: 8, type: 'subwoofer',
    fs: 26.5, qts: 0.52, qes: 0.55, qms: 8.4, vas: 41.0, xmax: 7.5, re: 5.3,
    le: 1.3, sd: 220.0, bl: 8.9, mms: 40.0, cms: 0.9, rms: 1.6, pe: 150,
    sensitivity: 87.0, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'Peerless XLS-830452', manufacturer: 'Peerless', size_inches: 10, type: 'subwoofer',
    fs: 20.0, qts: 0.46, qes: 0.48, qms: 9.4, vas: 62.0, xmax: 12.5, re: 3.5,
    le: 1.2, sd: 346.0, bl: 12.0, mms: 120.0, cms: 0.53, rms: 1.6, pe: 300,
    sensitivity: 85.0, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'TIW300', manufacturer: 'Scan-Speak', size_inches: 12, type: 'subwoofer',
    fs: 19.0, qts: 0.35, qes: 0.37, qms: 6.0, vas: 190.0, xmax: 13.0, re: 3.0,
    le: 0.9, sd: 466.0, bl: 11.5, mms: 145.0, cms: 0.48, rms: 2.9, pe: 300,
    sensitivity: 88.0, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'Revelator 18W/8531G00', manufacturer: 'Scan-Speak', size_inches: 6.5, type: 'midwoofer',
    fs: 35.0, qts: 0.31, qes: 0.34, qms: 3.5, vas: 20.0, xmax: 6.5, re: 5.5,
    le: 0.4, sd: 137.0, bl: 6.9, mms: 13.5, cms: 1.1, rms: 0.7, pe: 70,
    sensitivity: 87.5, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'Eminence Lab 12', manufacturer: 'Eminence', size_inches: 12, type: 'subwoofer',
    fs: 22.0, qts: 0.39, qes: 0.4, qms: 8.5, vas: 108.0, xmax: 13.0, re: 3.3,
    le: 1.4, sd: 466.0, bl: 12.7, mms: 145.0, cms: 0.36, rms: 2.3, pe: 400,
    sensitivity: 89.0, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'Eminence Kappa 15A', manufacturer: 'Eminence', size_inches: 15, type: 'subwoofer',
    fs: 40.0, qts: 0.42, qes: 0.44, qms: 6.9, vas: 214.0, xmax: 3.9, re: 5.4,
    le: 1.9, sd: 855.0, bl: 15.0, mms: 92.0, cms: 0.17, rms: 3.3, pe: 450,
    sensitivity: 98.0, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'Eminence Beta 12A', manufacturer: 'Eminence', size_inches: 12, type: 'woofer',
    fs: 45.0, qts: 0.22, qes: 0.24, qms: 3.7, vas: 90.0, xmax: 3.0, re: 5.3,
    le: 1.3, sd: 519.0, bl: 15.6, mms: 40.0, cms: 0.31, rms: 3.0, pe: 250,
    sensitivity: 99.0, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'W3-1364SA', manufacturer: 'Tang Band', size_inches: 3, type: 'fullrange',
    fs: 110.0, qts: 0.68, qes: 0.75, qms: 6.5, vas: 0.6, xmax: 5.0, re: 6.7,
    le: 0.3, sd: 32.0, bl: 4.2, mms: 3.6, cms: 0.58, rms: 0.4, pe: 15,
    sensitivity: 82.0, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'W5-1138SMF', manufacturer: 'Tang Band', size_inches: 5.25, type: 'fullrange',
    fs: 51.0, qts: 0.52, qes: 0.58, qms: 5.0, vas: 8.0, xmax: 5.5, re: 3.6,
    le: 0.4, sd: 88.0, bl: 5.1, mms: 11.0, cms: 0.9, rms: 0.7, pe: 40,
    sensitivity: 86.0, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'W8-1808', manufacturer: 'Tang Band', size_inches: 8, type: 'fullrange',
    fs: 37.0, qts: 0.46, qes: 0.5, qms: 5.4, vas: 45.0, xmax: 9.0, re: 6.2,
    le: 0.7, sd: 214.0, bl: 9.8, mms: 34.0, cms: 0.55, rms: 1.4, pe: 40,
    sensitivity: 89.0, impedance: 8, source: 'manufacturer',
  },
  {
    name: 'JL Audio 12W6v3-D4', manufacturer: 'JL Audio', size_inches: 12, type: 'subwoofer',
    fs: 27.6, qts: 0.51, qes: 0.55, qms: 6.5, vas: 46.6, xmax: 16.0, re: 3.0,
    le: 3.0, sd: 500.0, bl: 14.0, mms: 175.0, cms: 0.19, rms: 4.7, pe: 600,
    sensitivity: 84.5, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'Sundown SA-12 D4', manufacturer: 'Sundown Audio', size_inches: 12, type: 'subwoofer',
    fs: 32.0, qts: 0.58, qes: 0.6, qms: 7.0, vas: 38.0, xmax: 19.0, re: 3.4,
    le: 4.2, sd: 490.0, bl: 16.0, mms: 205.0, cms: 0.12, rms: 5.9, pe: 750,
    sensitivity: 83.0, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'GRS 8SW-4HE', manufacturer: 'GRS', size_inches: 8, type: 'subwoofer',
    fs: 28.0, qts: 0.48, qes: 0.5, qms: 6.8, vas: 30.0, xmax: 10.0, re: 3.3,
    le: 1.1, sd: 220.0, bl: 9.0, mms: 55.0, cms: 0.58, rms: 1.4, pe: 200,
    sensitivity: 84.0, impedance: 4, source: 'community',
  },
  {
    name: 'B&C 18SW115-4', manufacturer: 'B&C Speakers', size_inches: 18, type: 'subwoofer',
    fs: 30.0, qts: 0.34, qes: 0.35, qms: 8.6, vas: 205.0, xmax: 15.0, re: 3.2,
    le: 2.8, sd: 1210.0, bl: 21.0, mms: 285.0, cms: 0.1, rms: 6.2, pe: 1000,
    sensitivity: 96.0, impedance: 4, source: 'manufacturer',
  },
  {
    name: 'Faital Pro 15PR400', manufacturer: 'Faital Pro', size_inches: 15, type: 'woofer',
    fs: 45.0, qts: 0.29, qes: 0.31, qms: 5.4, vas: 105.0, xmax: 6.5, re: 5.4,
    le: 1.5, sd: 855.0, bl: 19.5, mms: 68.0, cms: 0.18, rms: 3.6, pe: 400,
    sensitivity: 97.5, impedance: 8, source: 'manufacturer',
  },
];

export default seedDrivers;
