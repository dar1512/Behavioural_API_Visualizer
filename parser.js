class Parser {

    constructor(input) {
        this.input = input.replace(/\s+/g, "");
        this.position = 0;
        this.recursions = new Map();
    }

    current() {
        return this.input[this.position];
    }

    startsWith(text) {
        return this.input.startsWith(text, this.position);
    }

    consume(text) {
        if (!this.startsWith(text)) {
            throw new Error(
                `Expected "${text}" at position ${this.position}`
            );
        }

        this.position += text.length;
    }

    parse() {

        if (!this.input) {
            throw new Error("Specification cannot be empty.");
        }

        const result = this.parseBehaviour();

        if (this.position < this.input.length) {
            throw new Error(
                `Unexpected character "${this.current()}" at position ${this.position}`
            );
        }

        this.validateReferences(result);

        return result;
    }


    parseBehaviour() {

        /* END */

        if (this.startsWith("end")) {

            this.consume("end");

            return {
                type: "end"
            };
        }


        /* SEND */

        if (this.current() === "!") {
            return this.parseAction("send");
        }


        /* RECEIVE */

        if (this.current() === "?") {
            return this.parseAction("receive");
        }


        /* EXTERNAL CHOICE */

        if (this.current() === "&") {
            return this.parseChoice("external");
        }


        /* INTERNAL CHOICE */

        if (this.current() === "⊕") {
            return this.parseChoice("internal");
        }


        /* ASCII alternative for internal choice */

        if (this.current() === "+") {
            return this.parseChoice("internal");
        }


        /* RECURSION */

        if (this.current() === "μ") {

            this.position++;

            return this.parseRecursion();
        }


        /* Alternative: muX.S */

        if (this.startsWith("mu")) {

            this.consume("mu");

            return this.parseRecursion();
        }


        /* RECURSION REFERENCE */

        if (
            this.position < this.input.length &&
            /[A-Z]/.test(this.current())
        ) {
            return this.parseReference();
        }


        throw new Error(
            `Unexpected character "${this.current()}" at position ${this.position}`
        );
    }


    /* =====================================================
       ACTION
    ===================================================== */

    parseAction(actionType) {

        this.position++;

        const valueType = this.parseValueType();

        const node = {
            type: actionType,
            valueType: valueType,
            next: null
        };


        if (this.current() === ".") {

            this.position++;

            node.next = this.parseBehaviour();
        }


        return node;
    }


    /* =====================================================
       VALUE TYPE
    ===================================================== */



parseValueType() {
    const directory = window.typeDirectory;

    // Ensure the shared directory has loaded successfully.
    if (!directory || !directory.loaded) {
        throw new Error(
            "The shared type directory has not finished loading. Please wait and try again."
        );
    }

    if (!Array.isArray(directory.types) || directory.types.length === 0) {
        throw new Error(
            "No shared types are available. Please refresh the type directory."
        );
    }

    // Build the supported type list from Supabase.
    // Match longer names first to avoid partial matches.
    const supportedTypes = directory.types
        .map(type => type.name)
        .filter(name =>
            typeof name === "string" &&
            /^[A-Za-z][A-Za-z0-9_]{0,49}$/.test(name)
        )
        .sort((a, b) => b.length - a.length);

    const remaining = this.input.substring(this.position);

    for (const type of supportedTypes) {
        if (
            remaining.startsWith(type) &&
            !/[A-Za-z0-9_]/.test(remaining.charAt(type.length))
        ) {
            this.position += type.length;
            return type;
        }
    }

    throw new Error(
        `Unsupported value type at position ${this.position}. ` +
        `Available types: ${supportedTypes.join(", ")}`
    );
}




    /* =====================================================
       CHOICE
    ===================================================== */

    parseChoice(choiceType) {

        this.position++;


        if (this.current() !== "{") {

            throw new Error(
                `Expected "{" after choice`
            );
        }

        this.position++;


        const branches = [];


        if (this.current() === "}") {

            throw new Error(
                "Choice must contain at least one branch."
            );
        }


        while (true) {

            const label = this.parseLabel();


            if (this.current() !== ":") {

                throw new Error(
                    `Expected ":" after branch "${label}"`
                );
            }

            this.position++;


            const behaviour =
                this.parseBehaviour();


            branches.push({
                label: label,
                next: behaviour
            });


            if (this.current() === ",") {

                this.position++;

                continue;
            }


            if (this.current() === "}") {

                this.position++;

                break;
            }


            throw new Error(
                `Expected "," or "}" at position ${this.position}`
            );
        }


        return {

            type:
                choiceType === "external"
                    ? "external-choice"
                    : "internal-choice",

            branches: branches
        };
    }


    parseLabel() {

        const start = this.position;


        while (
            this.position < this.input.length &&
            /[A-Za-z0-9_-]/.test(this.current())
        ) {

            this.position++;
        }


        if (start === this.position) {

            throw new Error(
                `Expected branch label at position ${this.position}`
            );
        }


        return this.input.substring(
            start,
            this.position
        );
    }


    /* =====================================================
       RECURSION
    ===================================================== */

    parseRecursion() {

        const variable =
            this.parseVariable();


        if (this.current() !== ".") {

            throw new Error(
                `Expected "." after ${variable}`
            );
        }


        this.position++;


        /*
         * IMPORTANT:
         *
         * Create a recursion node FIRST.
         *
         * Then parse its body.
         */

        const node = {

            type: "recursion",

            variable: variable,

            body: null
        };


        /*
         * Store the definition before parsing
         * the body.
         *
         * This means X can safely refer to
         * the recursion while parsing.
         */

        this.recursions.set(
            variable,
            node
        );


        node.body =
            this.parseBehaviour();


        return node;
    }


    /* =====================================================
       VARIABLE
    ===================================================== */

    parseVariable() {

        if (
            this.position >= this.input.length ||
            !/[A-Z]/.test(this.current())
        ) {

            throw new Error(
                `Expected recursion variable at position ${this.position}`
            );
        }


        const variable =
            this.current();

        this.position++;


        return variable;
    }


    /* =====================================================
       REFERENCE
    ===================================================== */

    parseReference() {

    const variable = this.parseVariable();

    const reference = {
        type: "reference",
        variable: variable,
        definition: this.recursions.get(variable) || null
    };

    return reference;
}


    /* =====================================================
       VALIDATION
    ===================================================== */


validateReferences(node) {

    if (!node) {
        return;
    }

    if (node.type === "reference") {

        const definition = this.recursions.get(node.variable);

        if (!definition) {
            throw new Error(
                `Undefined recursion variable "${node.variable}"`
            );
        }

        // Link this reference to its recursion definition.
        node.definition = definition;

        return;
    }

    if (
        node.type === "send" ||
        node.type === "receive"
    ) {
        this.validateReferences(node.next);
        return;
    }

    if (node.type === "recursion") {
        this.validateReferences(node.body);
        return;
    }

    if (
        node.type === "external-choice" ||
        node.type === "internal-choice"
    ) {
        for (const branch of node.branches) {
            this.validateReferences(branch.next);
        }
    }
}

}

// Browser and Node/Vitest exports.
if (typeof window !== "undefined") {
    window.Parser = Parser;
}

if (typeof module !== "undefined" && module.exports) {
    module.exports = Parser;
}
