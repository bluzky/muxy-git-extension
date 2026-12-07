import { run } from "@/core/git";

const THREADS = `query($owner: String!, $name: String!, $number: Int!) {
  repository(owner: $owner, name: $name) {
    pullRequest(number: $number) {
      reviewThreads(first: 100) {
        nodes {
          id isResolved isOutdated path line startLine originalLine originalStartLine diffSide
          comments(first: 100) { nodes { databaseId body createdAt url author { login } } }
        }
      }
    }
  }
}`;

const json = async (argv, opts) => JSON.parse((await run(argv, opts)) || "null");

export async function reviewThreads(number) {
  const data = await json(["gh", "api", "graphql", "-F", "owner={owner}", "-F", "name={repo}", "-F", `number=${Number(number)}`, "-f", `query=${THREADS}`]);
  return data?.data?.repository?.pullRequest?.reviewThreads?.nodes ?? [];
}

export function replyToComment(number, commentId, body) {
  return json(["gh", "api", "--method", "POST", `repos/{owner}/{repo}/pulls/${Number(number)}/comments/${Number(commentId)}/replies`, "-f", `body=${body}`]);
}

export function setThreadResolved(threadId, resolved) {
  const mutation = resolved ? "resolveReviewThread" : "unresolveReviewThread";
  return json(["gh", "api", "graphql", "-f", `query=mutation($id: ID!) { ${mutation}(input: { threadId: $id }) { thread { isResolved } } }`, "-f", `id=${threadId}`]);
}

export function submitReview(number, payload) {
  return json(["gh", "api", "--method", "POST", `repos/{owner}/{repo}/pulls/${Number(number)}/reviews`, "--input", "-"], { stdin: JSON.stringify(payload) });
}
