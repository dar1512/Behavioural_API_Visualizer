
/*
 * Behavioural Subtyping Checker
 *
 * Supabase is the source of truth for registered data types
 * and their subtype relationships.
 *
 * Supports:
 * - Dynamic registered types
 * - Registered subtype relationships
 * - Numeric and string refinements
 * - Send and receive variance
 * - External and internal choice
 * - Recursion
 */

class SubtypeChecker {
    constructor() {
        this.visited = new Set();
        this.reasons = [];
        this.nodeIds = new WeakMap();
        this.nextNodeId = 1;
    }

    // ---------------------------------------------
    // SHARED TYPE DIRECTORY
    // ---------------------------------------------

    getDirectory() {
        return window.typeDirectory?.types || [];
    }

    getRegisteredType(name) {
        return this.getDirectory().find(
            type => type.name === name
        ) || null;
    }

    isRegisteredType(name) {
        return Boolean(this.getRegisteredType(name));
    }

    getRegisteredParents(name) {
        const type = this.getRegisteredType(name);

        if (!type) return [];

        const directory = this.getDirectory();

        return (type.relationships || [])
            .map(parentId => {
                const parent = directory.find(
                    item => item.id === parentId
                );

                return parent?.name;
            })
            .filter(Boolean);
    }

    // ---------------------------------------------
    // REGISTERED SUBTYPE RELATIONSHIPS
    // ---------------------------------------------

    isRegisteredSubtype(subType, superType) {
        const queue = [subType];
        const seen = new Set();

        while (queue.length > 0) {
            const current = queue.shift();

            if (seen.has(current)) continue;

            seen.add(current);

            const parents = this.getRegisteredParents(current);

            for (const parent of parents) {
                if (parent === superType) {
                    return true;
                }

                queue.push(parent);
            }
        }

        return false;
    }

    // ---------------------------------------------
    // GENERAL BASE-TYPE SUBTYPE CHECKING
    // ---------------------------------------------

    isBaseSubtype(subType, superType) {
        if (subType === superType) return true;

        const directory = window.typeDirectory;

        if (!directory || !directory.loaded) {
            console.error(
                "Shared type directory is not loaded."
            );
            return false;
        }

        const types = directory.types || [];

        const subtypeRecord = types.find(
            type => type.name === subType
        );

        const supertypeRecord = types.find(
            type => type.name === superType
        );

        if (!subtypeRecord || !supertypeRecord) {
            return false;
        }

        if (this.isRefinementSubtype(subType, superType)) {
            return true;
        }

        const queue = [subtypeRecord.id];
        const visited = new Set();

        while (queue.length > 0) {
            const currentId = queue.shift();

            if (visited.has(currentId)) continue;

            visited.add(currentId);

            const currentType = types.find(
                type => type.id === currentId
            );

            if (!currentType) continue;

            for (const parentId of currentType.relationships || []) {
                if (parentId === supertypeRecord.id) {
                    return true;
                }

                queue.push(parentId);
            }
        }

        return false;
    }

    // ---------------------------------------------
    // REFINEMENT SUBTYPE CHECKING
    // ---------------------------------------------

    isRefinementSubtype(subType, superType) {
        const sub = this.getRegisteredType(subType);
        const sup = this.getRegisteredType(superType);

        if (!sub || !sup) return false;

        const subDef = sub.definition;
        const supDef = sup.definition;

        if (!subDef || subDef.kind !== "refinement") {
            return false;
        }

        if (superType === subDef.base) {
            return true;
        }

        if (
            supDef &&
            supDef.kind === "refinement" &&
            subDef.base === supDef.base
        ) {
            return this.constraintsAreNarrower(
                subDef.constraints,
                supDef.constraints,
                subDef.base
            );
        }

        if (
            this.isRegisteredType(subDef.base) &&
            this.isRegisteredSubtype(subDef.base, superType)
        ) {
            return true;
        }

        return false;
    }

    // ---------------------------------------------
    // REFINEMENT CONSTRAINT COMPARISON
    // ---------------------------------------------

    constraintsAreNarrower(sub, sup, base) {
        if (!sub || !sup) return false;

        if (base === "int" || base === "number") {
            const minimumOK =
                sup.minimum === undefined ||
                (
                    sub.minimum !== undefined &&
                    sub.minimum >= sup.minimum
                );

            const maximumOK =
                sup.maximum === undefined ||
                (
                    sub.maximum !== undefined &&
                    sub.maximum <= sup.maximum
                );

            return minimumOK && maximumOK;
        }

        if (base === "string") {
            const minLengthOK =
                sup.minLength === undefined ||
                (
                    sub.minLength !== undefined &&
                    sub.minLength >= sup.minLength
                );

            const maxLengthOK =
                sup.maxLength === undefined ||
                (
                    sub.maxLength !== undefined &&
                    sub.maxLength <= sup.maxLength
                );

            return minLengthOK && maxLengthOK;
        }

        return false;
    }

    // ---------------------------------------------
    // PUBLIC BEHAVIOURAL SUBTYPE COMPARISON
    // ---------------------------------------------

    isSubtype(subtype, supertype) {
    this.visited.clear();
    this.reasons = [];

    this.lastResult = this.compare(subtype, supertype);

    return this.lastResult;
}

    compare(subtype, supertype) {
        if (!subtype || !supertype) {
            this.reasons.push(
                "One of the behaviours is missing."
            );

            return false;
        }

        // Resolve recursion references.
        if (subtype.type === "reference") {
            if (!subtype.definition) {
                this.reasons.push(
                    `Cannot resolve recursion reference ${subtype.variable}.`
                );

                return false;
            }

            subtype = subtype.definition;
        }

        if (supertype.type === "reference") {
            if (!supertype.definition) {
                this.reasons.push(
                    `Cannot resolve recursion reference ${supertype.variable}.`
                );

                return false;
            }

            supertype = supertype.definition;
        }

        const pair = this.makePairKey(subtype, supertype);

        if (this.visited.has(pair)) return true;

        this.visited.add(pair);

        // -----------------------------------------
        // TERMINATION
        // -----------------------------------------

        if (
            subtype.type === "end" &&
            supertype.type === "end"
        ) {
            return true;
        }

        if (
            subtype.type === "end" ||
            supertype.type === "end"
        ) {
            this.reasons.push(
                `Termination mismatch: ${subtype.type} cannot replace ${supertype.type}.`
            );

            return false;
        }

        // -----------------------------------------
        // SEND: COVARIANT
        // -----------------------------------------

        if (
            subtype.type === "send" &&
            supertype.type === "send"
        ) {
            if (
                !this.isBaseSubtype(
                    subtype.valueType,
                    supertype.valueType
                )
            ) {
                this.reasons.push(
                    `Send type mismatch: ${subtype.valueType} is not a subtype of ${supertype.valueType}. For a send action, the replacement must send a type no broader than the original contract.`
                );

                return false;
            }

            return this.compare(
                subtype.next,
                supertype.next
            );
        }

        // -----------------------------------------
        // RECEIVE: CONTRAVARIANT
        // -----------------------------------------

        if (
            subtype.type === "receive" &&
            supertype.type === "receive"
        ) {
            if (
                !this.isBaseSubtype(
                    supertype.valueType,
                    subtype.valueType
                )
            ) {
                this.reasons.push(
                    `Receive type mismatch: ${supertype.valueType} is not a subtype of ${subtype.valueType}. The replacement must accept at least the values accepted by the original contract.`
                );

                return false;
            }

            return this.compare(
                subtype.next,
                supertype.next
            );
        }

        // -----------------------------------------
        // EXTERNAL CHOICE
        // -----------------------------------------

        if (
            subtype.type === "external-choice" &&
            supertype.type === "external-choice"
        ) {
            if (
                this.hasDuplicateLabels(subtype.branches) ||
                this.hasDuplicateLabels(supertype.branches)
            ) {
                return false;
            }

            const sub = this.branchMap(subtype.branches);
            const sup = this.branchMap(supertype.branches);

            for (const [label, branch] of sup) {
                if (!sub.has(label)) {
                    this.reasons.push(
                        `External choice is missing required branch "${label}".`
                    );

                    return false;
                }

                if (
                    !this.compare(
                        sub.get(label).next,
                        branch.next
                    )
                ) {
                    this.reasons.push(
                        `External choice branch "${label}" is incompatible.`
                    );

                    return false;
                }
            }

            return true;
        }

        // -----------------------------------------
        // INTERNAL CHOICE
        // -----------------------------------------

        if (
            subtype.type === "internal-choice" &&
            supertype.type === "internal-choice"
        ) {
            if (
                this.hasDuplicateLabels(subtype.branches) ||
                this.hasDuplicateLabels(supertype.branches)
            ) {
                return false;
            }

            const sub = this.branchMap(subtype.branches);
            const sup = this.branchMap(supertype.branches);

            for (const [label, branch] of sub) {
                if (!sup.has(label)) {
                    this.reasons.push(
                        `Internal choice contains unsupported branch "${label}".`
                    );

                    return false;
                }

                if (
                    !this.compare(
                        branch.next,
                        sup.get(label).next
                    )
                ) {
                    this.reasons.push(
                        `Internal choice branch "${label}" is incompatible.`
                    );

                    return false;
                }
            }

            return true;
        }

        // -----------------------------------------
        // RECURSION
        // -----------------------------------------

        if (
            subtype.type === "recursion" &&
            supertype.type === "recursion"
        ) {
            return this.compare(
                subtype.body,
                supertype.body
            );
        }

        if (subtype.type === "recursion") {
            return this.compare(
                subtype.body,
                supertype
            );
        }

        if (supertype.type === "recursion") {
            return this.compare(
                subtype,
                supertype.body
            );
        }

        // -----------------------------------------
        // INCOMPATIBLE BEHAVIOUR
        // -----------------------------------------

        this.reasons.push(
            `Behaviour mismatch: ${subtype.type} cannot replace ${supertype.type}.`
        );

        return false;
    }

    // ---------------------------------------------
    // RECURSION TRACKING
    // ---------------------------------------------

    makePairKey(a, b) {
        if (!this.nodeIds.has(a)) {
            this.nodeIds.set(a, this.nextNodeId++);
        }

        if (!this.nodeIds.has(b)) {
            this.nodeIds.set(b, this.nextNodeId++);
        }

        return `${this.nodeIds.get(a)}:${this.nodeIds.get(b)}`;
    }

    // ---------------------------------------------
    // CHOICE BRANCH UTILITIES
    // ---------------------------------------------

    hasDuplicateLabels(branches) {
        const labels = new Set();

        for (const branch of branches || []) {
            if (labels.has(branch.label)) {
                this.reasons.push(
                    `Duplicate choice branch label "${branch.label}".`
                );

                return true;
            }

            labels.add(branch.label);
        }

        return false;
    }

    branchMap(branches) {
        return new Map(
            (branches || []).map(branch => [
                branch.label,
                branch
            ])
        );
    }

    // ---------------------------------------------
    // EXPLANATION
    // ---------------------------------------------

    explain() {
    if (this.lastResult === undefined) {
        return "No comparison has been performed.";
    }

    if (this.lastResult) {
        return "The subtype comparison succeeded.";
    }

    return this.reasons.length
        ? this.reasons.join("\n")
        : "The subtype comparison failed.";
}
}

// Make the checker available in the browser.
if (typeof window !== "undefined") {
    window.SubtypeChecker = SubtypeChecker;
}

// Make the checker available to Vitest/Node.
if (typeof module !== "undefined" && module.exports) {
    module.exports = SubtypeChecker;
}
