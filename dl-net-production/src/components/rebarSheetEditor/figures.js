// Reads src/library/rebarLibrary.json (bars, hooks and figures of the DL-NET manual)
// and turns each figure into: form params, definition line, length, weight and dimensions.
// To change a figure, a formula or a bar weight, edit the JSON (see README).

import LIBRARY from '../../library/rebarLibrary.json';
import { compileExpression } from './expression';


export { LIBRARY };

export const BARS = LIBRARY.bars;
export const BARS_BY_CODE = Object.fromEntries(BARS.map((bar) => [bar.code, bar]));
export const DEFAULT_BAR = LIBRARY.defaultBar ?? BARS[0]?.code;


// ---------- Helpers ----------

// Accepts "0.5", ".5" and "0,5"
export const toNumber = (value) => {
    if (value === '' || value === null || value === undefined) return null;
    const number = Number(String(value).trim().replace(',', '.'));
    return Number.isFinite(number) ? number : NaN;
};

// Number as written in the definition line: 0.300 -> "0.3"
const fmt = (value) => String(Number(Number(value).toFixed(3)));

export const round2 = (value) => Math.round(value * 100) / 100;

const ceilCm = (value) => Math.ceil(value * 100 - 1e-9) / 100;

const isEmpty = (value) => value === null || value === undefined || value === '' || value === false;


// Default hook length from the library: max(dbFactor * db, min), rounded up to the cm.
// Returns 0 for types that are not hooks (straight end, anchor, bolt, thread...).
export const defaultHook = (diameter, type) => {
    const hook = LIBRARY.hooks[type];
    const db = BARS_BY_CODE[diameter]?.db;
    if (!hook || db === undefined) return 0;
    return ceilCm(Math.max(hook.dbFactor * db, hook.min ?? 0));
};

// Param "default": a number, "hook:G" (library hook) or "hook:$param" (hook type chosen in another param)
const resolveDefault = (param, raw, diameter) => {
    const spec = param.default;
    if (spec === undefined) return null;
    if (typeof spec === 'number') return spec;
    if (typeof spec === 'string' && spec.startsWith('hook:')) {
        const type = spec.slice(5);
        return defaultHook(diameter, type.startsWith('$') ? raw[type.slice(1)] : type);
    }
    return null;
};


// ---------- Definition line templates ----------
// "{X}"      value of X; the whole token is omitted when X is empty
// "{X?}"     value of X, or nothing when empty (token is kept)
// "{X!}"     value of X or its default
// "{X?text}" "text" when X is set (e.g. "{outward?-}")

const TOKEN = /\{(\w+)([?!]?)([^}]*)\}/g;

const renderToken = (template, raw, resolved) => {
    let omit = false;
    const text = template.replace(TOKEN, (_, key, modifier, extra) => {
        if (modifier === '?' && extra) return raw[key] ? extra : '';
        const value = modifier === '!' ? resolved[key] : raw[key];
        if (isEmpty(value)) {
            if (modifier !== '?') omit = true;
            return '';
        }
        return typeof value === 'number' ? fmt(value) : String(value);
    });
    return omit ? null : text;
};

// Dimension labels: "Gancho {hookType}" -> "Gancho L"
const renderLabel = (template, resolved) =>
    template.replace(TOKEN, (_, key) => (isEmpty(resolved[key]) ? '' : String(resolved[key])));


// ---------- Polylines (length handler "polyline") ----------
// Tokens: hooks (G/L/U with optional length, "-" = other side) and segments:
//   .4X  -.5Y  (axis)   .5/.3 (x/y)   .7<45 (length<angle)   -.5 (length)
// A segment followed by "F<flecha>" is an arc defined by its chord and sagitta.

const NUM = '-?\\d*\\.?\\d+';
const AXIS = new RegExp(`^(${NUM})[XY]$`);
const XY = new RegExp(`^(${NUM})/(${NUM})$`);
const POLAR = new RegExp(`^(${NUM})<(${NUM})$`);
const PLAIN = new RegExp(`^(${NUM})$`);
const HOOK = /^(-?)([GLU])(\d*\.?\d+)?$/;

const arcLength = (chord, sagitta) => {
    const f = Math.abs(sagitta);
    if (f === 0) return chord;
    const radius = (chord * chord / 4 + f * f) / (2 * f);
    let angle = 2 * Math.asin(Math.min(1, chord / (2 * radius)));
    if (f > chord / 2) angle = 2 * Math.PI - angle; // more than half a circle
    return radius * angle;
};

export const parsePolyline = (input, diameter) => {
    const tokens = String(input).replace(/,/g, '.').trim().toUpperCase().split(/\s+/).filter(Boolean);
    let total = 0;
    let segments = 0;

    for (const token of tokens) {
        const hook = token.match(HOOK);
        if (hook) {
            total += hook[3] ? Number(hook[3]) : defaultHook(diameter, hook[2]);
            continue;
        }

        const [chordPart, sagittaPart, extra] = token.split('F');
        if (extra !== undefined) return { error: `Segmento inválido: ${token}` };

        let chord = null;
        let match;
        if ((match = chordPart.match(AXIS)) || (match = chordPart.match(POLAR)) || (match = chordPart.match(PLAIN))) {
            chord = Math.abs(Number(match[1]));
        } else if ((match = chordPart.match(XY))) {
            chord = Math.hypot(Number(match[1]), Number(match[2]));
        }
        if (chord === null) return { error: `Segmento inválido: ${token}` };

        if (sagittaPart !== undefined) {
            if (!PLAIN.test(sagittaPart)) return { error: `Flecha inválida en: ${token}` };
            total += arcLength(chord, Number(sagittaPart));
        } else {
            total += chord;
        }
        segments++;
    }

    if (segments === 0) return { error: 'Agrega al menos un segmento' };
    return { length: total };
};

const LENGTH_HANDLERS = {
    polyline: (spec, raw, diameter) => parsePolyline(raw[spec.param] ?? '', diameter)
};


// ---------- Rules that involve several params (not expressible in the JSON) ----------

const validateBarEnds = (p) => {
    const errors = {};
    if (!p.endI && p.endJ) errors.endJ = 'Define primero el extremo I';
    if (!p.endI && p.lenI !== null) errors.lenI = 'Elige el tipo del extremo I';
    if (!p.endJ && p.lenJ !== null) errors.lenJ = 'Elige el tipo del extremo J';
    if (p.oppositeJ && !['L', 'U'].includes(p.endJ)) errors.oppositeJ = 'Solo para ganchos L o U';
    return errors;
};

const RULES = {
    C: (p) => (!p.hookType && p.hook !== null ? { hook: 'Elige el tipo de gancho' } : {}),
    A: (p) => {
        if (p.N2 !== null && p.S2 === null) return { S2: 'Obligatorio si hay N2' };
        if (p.N2 === null && p.S2 !== null) return { N2: 'Obligatorio si hay S2' };
        return {};
    },
    T2: (p) => {
        const [x, y, z] = [p.a, p.b, p.c].sort((m, n) => m - n);
        return x + y > z ? {} : { c: 'Los lados no forman un triángulo' };
    },
    M: (p) => {
        if ((p.B === null) !== (p.H === null)) return { [p.B === null ? 'B' : 'H']: 'Indica base y altura juntas' };
        const pelos = ['b1', 'b2', 'h1', 'h2'];
        const given = pelos.filter((key) => p[key] !== null);
        if (given.length > 0 && p.B === null) return { B: 'Los pelos requieren base y altura' };
        if (given.length > 0 && given.length < 4) return { [pelos.find((key) => p[key] === null)]: 'Indica los 4 pelos' };
        return {};
    },
    B: validateBarEnds,
    V: validateBarEnds
};


// ---------- Compile the library ----------
// Formulas are compiled once. A figure with a broken formula is kept in the
// palette but reports the problem instead of computing a wrong value.

const compileFigure = (figure) => {
    const compiled = { ...figure, params: figure.params ?? [], description: figure.description ?? [] };
    try {
        const { length } = figure;
        if (typeof length === 'string') {
            compiled.lengthFn = compileExpression(length);
        } else if (length && length.byParam) {
            const cases = Object.fromEntries(
                Object.entries(length.cases).map(([value, formula]) => [value, compileExpression(formula)])
            );
            compiled.lengthFn = (vars) => {
                const fn = cases[vars[length.byParam]];
                if (!fn) throw new Error(`No hay fórmula para ${length.byParam} = "${vars[length.byParam]}"`);
                return fn(vars);
            };
        } else if (length && length.handler) {
            if (!LENGTH_HANDLERS[length.handler]) throw new Error(`Handler desconocido "${length.handler}"`);
            compiled.lengthHandler = length;
        }

        if (figure.unitWeight) compiled.unitWeightFn = compileExpression(figure.unitWeight);

        compiled.dimensionFns = (figure.dimensions ?? []).map((d) => ({
            ...d,
            fn: compileExpression(d.value)
        }));
    } catch (error) {
        compiled.libraryError = error.message;
        console.error(`rebarLibrary.json, figura ${figure.code}:`, error.message);
    }
    return compiled;
};

export const FIGURES = LIBRARY.figures.map(compileFigure);
export const FIGURES_BY_CODE = Object.fromEntries(FIGURES.map((figure) => [figure.code, figure]));


// Empty form values for a figure
export const initialValues = (figure) => Object.fromEntries(
    figure.params.map((param) => [
        param.key,
        param.type === 'checkbox' ? false : param.type === 'select' ? (param.options[0]?.value ?? '') : ''
    ])
);


// A parameter whose default is 0 must accept typing 0 (e.g. Traslapo of E)
const acceptsZero = (param) => Boolean(param.allowZero) || param.default === 0;

// ---------- Build a line ----------
// Validates the form and builds the line saved in reinforcements.lines.
// Returns { errors } or { errors: {}, line }.

export const buildLine = (figure, { quantity, diameter, values, notes = '' }) => {
    if (figure.libraryError) return { errors: { form: `Error en la librería: ${figure.libraryError}` } };

    const errors = {};
    const raw = {};

    const n = toNumber(quantity);
    if (n === null || Number.isNaN(n) || !Number.isInteger(n) || n < 1) errors.quantity = 'Entero mayor que 0';
    if (!figure.noDiameter && !BARS_BY_CODE[diameter]) errors.diameter = 'Elige un diámetro';

    for (const param of figure.params) {
        const input = values[param.key];

        if (param.type === 'checkbox') {
            raw[param.key] = Boolean(input);
            continue;
        }
        if (param.type === 'select') {
            raw[param.key] = input ?? '';
            continue;
        }
        if (param.type === 'text') {
            const text = (input ?? '').trim().replace(/\s+/g, ' ');
            raw[param.key] = text || null;
            if (!text && param.required) errors[param.key] = 'Obligatorio';
            else if (text && param.pattern && !new RegExp(param.pattern).test(text)) {
                errors[param.key] = param.patternMessage ?? 'Formato inválido';
            }
            continue;
        }

        // number / integer
        const value = toNumber(input);
        raw[param.key] = value;
        if (value === null) {
            if (param.required) errors[param.key] = 'Obligatorio';
        } else if (Number.isNaN(value)) {
            errors[param.key] = 'Número inválido';
        } else if (param.type === 'integer' && !Number.isInteger(value)) {
            errors[param.key] = 'Debe ser entero';
        } else if (value < 0 || (value === 0 && !acceptsZero(param))) {
            errors[param.key] = acceptsZero(param) ? 'No puede ser negativo' : 'Debe ser mayor que 0';
        }
    }

    if (Object.keys(errors).length === 0 && RULES[figure.code]) {
        Object.assign(errors, RULES[figure.code](raw));
    }
    if (Object.keys(errors).length > 0) return { errors };

    // Values used by the formulas: what the user typed, or the param default
    const resolved = { ...raw };
    for (const param of figure.params) {
        if (resolved[param.key] === null) resolved[param.key] = resolveDefault(param, raw, diameter);
    }

    let length = null;
    let unitWeight = null;
    let dimensions;
    try {
        if (figure.lengthFn) {
            length = figure.lengthFn(resolved);
        } else if (figure.lengthHandler) {
            const result = LENGTH_HANDLERS[figure.lengthHandler.handler](figure.lengthHandler, raw, diameter);
            if (result.error) return { errors: { [figure.lengthHandler.param]: result.error } };
            length = result.length;
        }
        if (figure.unitWeightFn) unitWeight = figure.unitWeightFn(resolved);

        const vars = { ...resolved, length };
        dimensions = figure.dimensionFns
            // showIf: hide the dimension when that variable is empty or 0
            .filter((d) => !d.showIf || (!isEmpty(vars[d.showIf]) && vars[d.showIf] !== 0))
            .map((d) => {
                const unit = d.unit ?? 'm';
                const value = d.fn(vars);
                return { label: renderLabel(d.label, vars), value: unit === 'm' ? round2(value) : value, unit };
            });
    } catch (error) {
        return { errors: { form: `Error en la librería: ${error.message}` } };
    }

    const bar = figure.noDiameter ? null : BARS_BY_CODE[diameter];
    let weight = null;
    if (figure.unitWeightFn) weight = n * unitWeight;
    else if (length !== null && bar) weight = length * bar.kgm * n;

    const description = [
        String(n),
        figure.code,
        bar?.code,
        ...figure.description.map((template) => renderToken(template, raw, resolved))
    ].filter((piece) => !isEmpty(piece)).join(' ');

    return {
        errors: {},
        line: {
            figure: figure.code,
            quantity: n,
            diameter: bar?.code ?? null,
            dimensions,
            length: length !== null ? round2(length) : null,
            weight: weight !== null ? round2(weight) : null,
            description,
            notes: notes.trim(),
            params: raw
        }
    };
};
