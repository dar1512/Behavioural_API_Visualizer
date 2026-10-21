/* Behavioural Subtyping Checker — provisional Web API base type hierarchy. */
class SubtypeChecker {
    constructor() {
        // Provisional Web API base-type hierarchy. Each entry lists its direct supertypes.
        // This is an extensible subtype DAG (lattice-style hierarchy), not a claim that
        // every possible type has a formally defined join/meet or runtime validator.
        this.baseLattice = {
            // Universal and broad categories
            top: [],
            scalar: ["top"],
            collection: ["top"],
            temporal: ["top"],
            binary: ["top"],
            jsonValue: ["top"],

            // Numeric types: int/integer are narrower than decimal; decimal is narrower than number.
            number: ["scalar", "jsonValue"],
            decimal: ["number"],
            int: ["decimal"],
            integer: ["decimal"],
            positiveInt: ["int"],
            nonNegativeInt: ["int"],
            negativeInt: ["int"],
            naturalNumber: ["nonNegativeInt"],
            evenInt: ["int"],
            oddInt: ["int"],
            float: ["decimal"],
            double: ["decimal"],
            percentage: ["decimal"],

            // String types and common refinements
            string: ["scalar", "jsonValue"],
            email: ["string"],
            url: ["string"],
            uuid: ["string"],
            phone: ["string"],
            nonEmptyString: ["string"],
            char: ["string"],
            identifier: ["string"],
            currencyCode: ["string"],
            postalCode: ["string"],
            ipv4: ["string"],
            dateString: ["string"],
            isoDateTime: ["dateString"],
            base64: ["string"],
            jsonText: ["string"],

            // Other JSON-compatible values
            boolean: ["scalar", "jsonValue"],
            null: ["jsonValue"],
            array: ["collection", "jsonValue"],
            list: ["array"],
            object: ["collection", "jsonValue"],
            map: ["object"],
            record: ["object"],

            // Non-JSON collections / payload types
            set: ["collection"],
            bytes: ["binary"],
            unit: ["top"],

            // Temporal values are distinct from strings containing dates/times.
            date: ["temporal"],
            time: ["temporal"],
            datetime: ["temporal"],
            timestamp: ["temporal"],
            duration: ["temporal"]
        };
        this.visited = new Set();
        this.reasons = [];
        this.nodeIds = new WeakMap();
        this.nextNodeId = 1;
    }
    isSubtype(subtype, supertype) {
        this.visited.clear(); this.reasons = [];
        return this.compare(subtype, supertype);
    }
    isBaseSubtype(subType, superType) {
        if (subType === superType) return true;
        if (!Object.prototype.hasOwnProperty.call(this.baseLattice, subType) ||
            !Object.prototype.hasOwnProperty.call(this.baseLattice, superType)) return false;
        const queue = [subType], seen = new Set();
        while (queue.length) {
            const current = queue.shift();
            if (seen.has(current)) continue;
            seen.add(current);
            for (const parent of this.baseLattice[current] || []) {
                if (parent === superType) return true;
                queue.push(parent);
            }
        }
        return false;
    }
    compare(subtype, supertype) {
        if (!subtype || !supertype) { this.reasons.push("One of the behaviours is missing."); return false; }
        if (subtype.type === "reference") {
            if (!subtype.definition) { this.reasons.push(`Cannot resolve recursion reference ${subtype.variable}.`); return false; }
            subtype = subtype.definition;
        }
        if (supertype.type === "reference") {
            if (!supertype.definition) { this.reasons.push(`Cannot resolve recursion reference ${supertype.variable}.`); return false; }
            supertype = supertype.definition;
        }
        const pair = this.makePairKey(subtype, supertype);
        if (this.visited.has(pair)) return true;
        this.visited.add(pair);
        if (subtype.type === "end" && supertype.type === "end") return true;
        if (subtype.type === "end" || supertype.type === "end") {
            this.reasons.push(`Termination mismatch: ${subtype.type} cannot replace ${supertype.type}.`); return false;
        }
        if (subtype.type === "send" && supertype.type === "send") {
            if (!this.isBaseSubtype(subtype.valueType, supertype.valueType)) {
                this.reasons.push(`Send type mismatch: ${subtype.valueType} is not a subtype of ${supertype.valueType}. For a send action, the replacement must send a type no broader than the original contract.`); return false;
            }
            return this.compare(subtype.next, supertype.next);
        }
        if (subtype.type === "receive" && supertype.type === "receive") {
            if (!this.isBaseSubtype(supertype.valueType, subtype.valueType)) {
                this.reasons.push(`Receive type mismatch: ${supertype.valueType} is not a subtype of ${subtype.valueType}. For a receive action, the replacement must accept at least the values accepted by the original contract (contravariance).`); return false;
            }
            return this.compare(subtype.next, supertype.next);
        }
        if (subtype.type === "external-choice" && supertype.type === "external-choice") {
            const sub = this.branchMap(subtype.branches), sup = this.branchMap(supertype.branches);
            for (const [label, branch] of sup) {
                if (!sub.has(label)) { this.reasons.push(`External choice is missing required branch "${label}".`); return false; }
                if (!this.compare(sub.get(label).next, branch.next)) { this.reasons.push(`External choice branch "${label}" is incompatible.`); return false; }
            }
            return true;
        }
        if (subtype.type === "internal-choice" && supertype.type === "internal-choice") {
            const sub = this.branchMap(subtype.branches), sup = this.branchMap(supertype.branches);
            for (const [label, branch] of sub) {
                if (!sup.has(label)) { this.reasons.push(`Internal choice contains unsupported branch "${label}".`); return false; }
                if (!this.compare(branch.next, sup.get(label).next)) { this.reasons.push(`Internal choice branch "${label}" is incompatible.`); return false; }
            }
            return true;
        }
        if (subtype.type === "recursion" && supertype.type === "recursion") return this.compare(subtype.body, supertype.body);
        if (subtype.type === "recursion") return this.compare(subtype.body, supertype);
        if (supertype.type === "recursion") return this.compare(subtype, supertype.body);
        this.reasons.push(`Behaviour mismatch: ${subtype.type} cannot replace ${supertype.type}.`);
        return false;
    }
    makePairKey(a, b) {
        if (!this.nodeIds.has(a)) this.nodeIds.set(a, this.nextNodeId++);
        if (!this.nodeIds.has(b)) this.nodeIds.set(b, this.nextNodeId++);
        return `${this.nodeIds.get(a)}:${this.nodeIds.get(b)}`;
    }
    branchMap(branches) { return new Map((branches || []).map(branch => [branch.label, branch])); }
    explain() { return this.reasons.length ? this.reasons.join("\n") : "No comparison has been performed."; }
}
window.SubtypeChecker = SubtypeChecker;
