// Small, safe evaluator for the length formulas of rebarLibrary.json.
// Supports: numbers, variables, + - * /, parentheses, PI and the functions below.
// No eval(): anything else is rejected when the formula is compiled.

const FUNCTIONS = {
    hypot: Math.hypot,
    sqrt: Math.sqrt,
    min: Math.min,
    max: Math.max,
    abs: Math.abs,
    ceil: Math.ceil,
    floor: Math.floor
};

const CONSTANTS = { PI: Math.PI };

const NUMBER = /^\d*\.?\d+$/;
const NAME = /^[A-Za-z_]\w*$/;


// Returns a function (variables) => number. Throws on syntax errors.
export const compileExpression = (source) => {
    const tokens = String(source).match(/\d*\.?\d+|[A-Za-z_]\w*|\S/g) ?? [];
    let pos = 0;

    const peek = () => tokens[pos];
    const next = () => tokens[pos++];
    const fail = (message) => { throw new Error(`${message} en la fórmula "${source}"`); };
    const expect = (token) => { if (next() !== token) fail(`Se esperaba "${token}"`); };

    const parseSum = () => {
        let node = parseProduct();
        while (peek() === '+' || peek() === '-') {
            const op = next();
            const left = node;
            const right = parseProduct();
            node = op === '+' ? (v) => left(v) + right(v) : (v) => left(v) - right(v);
        }
        return node;
    };

    const parseProduct = () => {
        let node = parseUnary();
        while (peek() === '*' || peek() === '/') {
            const op = next();
            const left = node;
            const right = parseUnary();
            node = op === '*' ? (v) => left(v) * right(v) : (v) => left(v) / right(v);
        }
        return node;
    };

    const parseUnary = () => {
        if (peek() === '-') {
            next();
            const operand = parseUnary();
            return (v) => -operand(v);
        }
        if (peek() === '+') {
            next();
            return parseUnary();
        }
        return parsePrimary();
    };

    const parsePrimary = () => {
        const token = next();
        if (token === undefined) fail('Fórmula incompleta');

        if (NUMBER.test(token)) {
            const value = Number(token);
            return () => value;
        }

        if (token === '(') {
            const inner = parseSum();
            expect(')');
            return inner;
        }

        if (NAME.test(token)) {
            if (peek() === '(') {
                const fn = FUNCTIONS[token];
                if (!fn) fail(`Función desconocida "${token}"`);
                next();
                const args = [];
                if (peek() !== ')') {
                    args.push(parseSum());
                    while (peek() === ',') {
                        next();
                        args.push(parseSum());
                    }
                }
                expect(')');
                return (v) => fn(...args.map((arg) => arg(v)));
            }

            if (token in CONSTANTS) {
                const value = CONSTANTS[token];
                return () => value;
            }

            return (v) => {
                const value = v[token];
                if (typeof value !== 'number' || !Number.isFinite(value)) {
                    throw new Error(`La variable "${token}" no tiene valor en la fórmula "${source}"`);
                }
                return value;
            };
        }

        return fail(`Símbolo inesperado "${token}"`);
    };

    const root = parseSum();
    if (pos < tokens.length) fail(`Símbolo inesperado "${tokens[pos]}"`);
    return root;
};
