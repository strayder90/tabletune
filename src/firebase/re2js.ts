/**
 * Stands in for the package `re2js` in the build, see `vite.config.ts`. Only the pipeline queries of Firestore use it, to
 * search with regular expressions. Remove the alias before using those: until then such a search ends in an error.
 */
export const RE2JS = {
    compile(): never {
        throw new Error('Searching with regular expressions is left out of this build');
    },
};
