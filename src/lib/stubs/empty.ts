// Stands in for optional jsPDF dependencies (html2canvas, canvg, dompurify)
// that are only used by jsPDF's html() and SVG support, which this app does
// not call. Keeps about 380 KB out of the build and the offline cache.
export default null
