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

        const remaining =
            this.input.substring(this.position);

        const supportedTypes = [
            "nonNegativeInt", "naturalNumber", "positiveInt", "negativeInt", "currencyCode",
            "nonEmptyString", "isoDateTime", "dateString", "jsonValue", "jsonText", "timestamp",
            "percentage", "identifier", "postalCode", "datetime", "duration", "integer", "decimal",
            "boolean", "number", "string", "email", "url", "phone", "uuid", "float", "double", "object",
            "array", "record", "collection", "temporal", "currencyCode", "base64", "timestamp",
            "duration", "naturalNumber", "nonNegativeInt", "positiveInt", "negativeInt", "evenInt",
            "oddInt", "postalCode", "dateString", "isoDateTime", "jsonValue", "scalar", "binary",
            "currencyCode", "identifier", "nonEmptyString", "percentage", "top", "char", "ipv4",
            "number", "string", "decimal", "integer", "int", "list", "map", "set", "bytes",
            "date", "time", "unit", "null"
        ].filter((value, index, all) => all.indexOf(value) === index)
         .sort((a, b) => b.length - a.length);

        for (const type of supportedTypes) {
            if (remaining.startsWith(type) && !/[A-Za-z0-9_]/.test(remaining.charAt(type.length))) {
                this.position += type.length;
                return type;
            }
        }

        throw new Error(
            `Expected a supported value type (for example int, decimal, number, email, url, boolean, array, object, date, datetime or unit) at position ${this.position}`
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

        const variable =
            this.parseVariable();


        return {

            type: "reference",

            variable: variable
        };
    }


    /* =====================================================
       VALIDATION
    ===================================================== */

    validateReferences(node) {

        if (!node) {
            return;
        }


        if (node.type === "reference") {

            if (!this.recursions.has(node.variable)) {

                throw new Error(
                    `Undefined recursion variable "${node.variable}"`
                );
            }

            return;
        }


        if (
            node.type === "send" ||
            node.type === "receive"
        ) {

            this.validateReferences(
                node.next
            );

            return;
        }


        if (node.type === "recursion") {

            this.validateReferences(
                node.body
            );

            return;
        }


        if (
            node.type === "external-choice" ||
            node.type === "internal-choice"
        ) {

            for (const branch of node.branches) {

                this.validateReferences(
                    branch.next
                );
            }
        }
    }
}


/* =========================================================
   VISUALISER
========================================================= */

class Visualiser {

    constructor(container) {

        this.container = container;
    }


    render(root) {

        this.container.innerHTML = "";


        const tree =
            document.createElement("div");

        tree.className = "tree";


        const column =
            document.createElement("div");

        column.className =
            "behaviour-column";


        this.renderNode(
            root,
            column
        );


        tree.appendChild(column);

        this.container.appendChild(tree);
    }


    renderNode(node, parent) {

        if (!node) {
            return;
        }


        /* SEND */

        if (node.type === "send") {

            this.addNode(
                parent,
                "! " + node.valueType,
                "Send " + node.valueType,
                "send",
                node
            );


            if (node.next) {

                this.addArrow(parent);

                this.renderNode(
                    node.next,
                    parent
                );
            }


            return;
        }


        /* RECEIVE */

        if (node.type === "receive") {

            this.addNode(
                parent,
                "? " + node.valueType,
                "Receive " + node.valueType,
                "receive",
                node
            );


            if (node.next) {

                this.addArrow(parent);

                this.renderNode(
                    node.next,
                    parent
                );
            }


            return;
        }


        /* END */

        if (node.type === "end") {

            this.addNode(
                parent,
                "END",
                "Termination",
                "end",
                node
            );

            return;
        }


        /* CHOICE */

        if (
            node.type === "external-choice" ||
            node.type === "internal-choice"
        ) {

            this.renderChoice(
                node,
                parent
            );

            return;
        }


        /* RECURSION */

        if (node.type === "recursion") {

            this.renderRecursion(
                node,
                parent
            );

            return;
        }


        /* REFERENCE */

        if (node.type === "reference") {

            this.renderReference(
                node,
                parent
            );

            return;
        }
    }


    /* =====================================================
       NODE
    ===================================================== */

    addNode(
        parent,
        label,
        description,
        cssClass,
        astNode = null
    ) {

        const node =
            document.createElement("div");

        node.className =
            `node ${cssClass}`;


        const labelElement =
            document.createElement("div");

        labelElement.className =
            "node-label";

        labelElement.textContent =
            label;


        const descriptionElement =
            document.createElement("div");

        descriptionElement.className =
            "node-description";

        descriptionElement.textContent =
            description;


        node.appendChild(
            labelElement
        );

        node.appendChild(
            descriptionElement
        );

        // Editor controls are added by subtype-ui.js when available.
        if (astNode && window.BehaviourEditor) {
            window.BehaviourEditor.addControls(node, astNode);
        }

        parent.appendChild(node);
    }


    /* =====================================================
       ARROW
    ===================================================== */

    addArrow(parent) {

        const arrow =
            document.createElement("div");

        arrow.className =
            "arrow";

        arrow.textContent =
            "↓";


        parent.appendChild(
            arrow
        );
    }


    /* =====================================================
       CHOICE
    ===================================================== */

    renderChoice(node, parent) {

        const external =
            node.type === "external-choice";


        const choiceNode =
            document.createElement("div");


        choiceNode.className =
            external
                ? "node external-choice"
                : "node internal-choice";


        const label =
            document.createElement("div");

        label.className =
            "node-label";


        label.textContent =
            external
                ? "& CHOICE"
                : "⊕ CHOICE";


        const description =
            document.createElement("div");

        description.className =
            "node-description";


        description.textContent =
            external
                ? "External Choice"
                : "Internal Choice";


        choiceNode.appendChild(label);

        choiceNode.appendChild(description);

        if (window.BehaviourEditor) {
            window.BehaviourEditor.addControls(choiceNode, node);
        }

        parent.appendChild(choiceNode);


        const branches =
            document.createElement("div");

        branches.className =
            "choice-container";


        for (const branch of node.branches) {

            const branchElement =
                document.createElement("div");

            branchElement.className =
                "branch";


            const branchLabel =
                document.createElement("div");

            branchLabel.className =
                "branch-label";

            branchLabel.textContent =
                branch.label;


            branchElement.appendChild(
                branchLabel
            );

            // Branch-level delete control; branch operations are handled separately
            // from editing ordinary action nodes.
            if (window.BehaviourEditor && typeof window.BehaviourEditor.addBranchControls === "function") {
                window.BehaviourEditor.addBranchControls(branchElement, node, branch);
            }

            const line =
                document.createElement("div");

            line.className =
                "branch-line";


            branchElement.appendChild(
                line
            );


            const behaviour =
                document.createElement("div");

            behaviour.className =
                "behaviour-column";


            this.renderNode(
                branch.next,
                behaviour
            );


            branchElement.appendChild(
                behaviour
            );


            branches.appendChild(
                branchElement
            );
        }


        parent.appendChild(
            branches
        );
    }


    /* =====================================================
       RECURSION
    ===================================================== */

    renderRecursion(node, parent) {

        const container =
            document.createElement("div");


        container.className =
            "recursion-container";


        const recursionNode =
            document.createElement("div");


        recursionNode.className =
            "node recursion";


        const label =
            document.createElement("div");

        label.className =
            "node-label";

        label.textContent =
            "μ" + node.variable;


        const description =
            document.createElement("div");

        description.className =
            "node-description";

        description.textContent =
            "Recursion Definition";


        recursionNode.appendChild(label);

        recursionNode.appendChild(description);

        if (window.BehaviourEditor) {
            window.BehaviourEditor.addControls(recursionNode, node);
        }


        container.appendChild(
            recursionNode
        );


        this.addArrow(container);


        /*
         * Render body.
         */

        this.renderNode(
            node.body,
            container
        );


        parent.appendChild(
            container
        );
    }


    /* =====================================================
       REFERENCE
    ===================================================== */

    renderReference(node, parent) {

        const reference =
            document.createElement("div");


        reference.className =
            "node reference";


        const label =
            document.createElement("div");

        label.className =
            "node-label";

        label.textContent =
            node.variable + " ↻";


        const description =
            document.createElement("div");

        description.className =
            "node-description";

        description.textContent =
            "Recursion Reference";


        reference.appendChild(label);

        reference.appendChild(description);


        parent.appendChild(
            reference
        );


        const arrow =
            document.createElement("div");

        arrow.className =
            "recursion-arrow";


        arrow.textContent =
            "↩ back to μ" +
            node.variable;


        parent.appendChild(
            arrow
        );
    }
}


/* =========================================================
   APPLICATION
========================================================= */

// Current AST used by the editor and syntax converter.
let currentTree = null;
window.currentTree = null;

const specInput =
    document.getElementById("specInput");

const visualiseBtn =
    document.getElementById("visualiseBtn");

const clearBtn =
    document.getElementById("clearBtn");

const visualisation =
    document.getElementById("visualisation");

const errorSection =
    document.getElementById("errorSection");

const errorMessage =
    document.getElementById("errorMessage");

const status =
    document.getElementById("status");


/* =========================================================
   VISUALISE
========================================================= */

function visualise() {

    const specification =
        specInput.value.trim();


    errorSection.classList.remove(
        "show"
    );


    if (!specification) {

        showError(
            "Please enter a specification."
        );

        return;
    }


    try {

        const parser =
            new Parser(specification);


        const tree =
            parser.parse();

        currentTree = tree;
        window.currentTree = tree;


        const visualiser =
            new Visualiser(
                visualisation
            );


        visualiser.render(tree);


        status.textContent =
            "✓ Valid specification";


    } catch (error) {

        showError(
            error.message
        );


        status.textContent =
            "✗ Invalid specification";


        visualisation.innerHTML = `
            <div class="empty-message">
                Unable to visualise specification.
            </div>
        `;
    }
}


/* =========================================================
   ERROR
========================================================= */

function showError(message) {

    errorMessage.textContent =
        message;

    errorSection.classList.add(
        "show"
    );
}


/* =========================================================
   BUTTONS
========================================================= */

visualiseBtn.addEventListener(
    "click",
    visualise
);


clearBtn.addEventListener(
    "click",
    function () {

        specInput.value = "";
        currentTree = null;
        window.currentTree = null;

        visualisation.innerHTML = `
            <div class="empty-message">
                Enter a specification and click
                <strong>Visualise</strong>.
            </div>
        `;

        status.textContent = "";

        errorSection.classList.remove(
            "show"
        );
    }
);


/* =========================================================
   EXAMPLES
========================================================= */

document
    .querySelectorAll(".example-btn")
    .forEach(button => {

        button.addEventListener(
            "click",
            function () {

                specInput.value =
                    this.dataset.example;

                visualise();
            }
        );
    });


/* =========================================================
   START
========================================================= */

visualise();