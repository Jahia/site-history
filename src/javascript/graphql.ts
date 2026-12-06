import { initGraphQLTada } from "gql.tada";
import type { introspection } from "./graphql-env.d.ts";

/** The graphql() of gql.tada, typed by schema.graphql, with the custom scalars of Jahia. */
export const graphql = initGraphQLTada<{
  introspection: introspection;
  scalars: { Long: number; Date: string };
}>();

export type { FragmentOf, ResultOf, VariablesOf } from "gql.tada";
export { readFragment } from "gql.tada";
