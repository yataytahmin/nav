/* Açık ve koyu görünüşün tuval renkleri. Sayfanın renkleri stil.css başındaki değişkenlerdedir. */
const ACIK = { zemin: '#F5F7F5', ince: '#E7ECE9', kalin: '#CFD8D3', eksen: '#93A69D', yazi: '#4E625B', murekkep: '#10241F', soluk: '#93A69D', tahmin: '#B5126B', son: '#C97800', yer: '#1A6E50', hale: '#FFFFFF', yaziHale: 'rgba(245,247,245,.94)', alan: 'rgba(181,18,107,.08)', yuz: '#DDE3E0', yuzHale: 'rgba(221,227,224,.94)', gecen: 'rgba(16,36,31,.17)', dolgu: '#C3CEC8', kesik: '#E3BDD0', tarama: '#C878A2', kesikYazi: '#8E0B53' };
const KOYU = { zemin: '#0D1814', ince: '#14231D', kalin: '#20332B', eksen: '#476156', yazi: '#9BAFA6', murekkep: '#E9F0EB', soluk: '#5C756A', tahmin: '#F277B6', son: '#EFA944', yer: '#5CC7A2', hale: '#0D1814', yaziHale: 'rgba(13,24,20,.92)', alan: 'rgba(242,119,182,.12)', yuz: '#15241F', yuzHale: 'rgba(21,36,31,.94)', gecen: 'rgba(233,240,235,.17)', dolgu: '#2B4238', kesik: '#4B2440', tarama: '#8C4270', kesikYazi: '#F79BCB' };
/** 2D haritanın renkleri: zemin gerçek görüntü olduğu için açık ve koyu görünüşte aynıdır */
export const HR = { zemin: '#39443B', ince: 'rgba(255,255,255,.1)', kalin: 'rgba(255,255,255,.27)', eksen: 'rgba(255,255,255,.55)', yazi: '#E3EAE4', murekkep: '#FFFFFF', tahmin: '#FF7DC0', son: '#FFB547', yer: '#6FE0B8', hale: '#14201B', yaziHale: 'rgba(16,26,21,.72)', alan: 'rgba(255,110,185,.1)', egri: 'rgba(255,255,255,.2)', egriYazi: '#D5DED7', perdeD: 'rgba(10,18,14,.24)' };
/** Şu anki renkler; tema değişince içeriği yenilenir */
export const R = { ...ACIK };
export const koyuMu = () => document.documentElement.dataset.tema === 'koyu';
export function temaYap(koyu) { if (koyu) document.documentElement.dataset.tema = 'koyu'; else delete document.documentElement.dataset.tema; Object.assign(R, koyu ? KOYU : ACIK); }
