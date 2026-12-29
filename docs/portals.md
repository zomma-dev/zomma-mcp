# Ready portals

Websites Zomma already works with. Connect one by its URL and call its actions right away over REST or MCP, with nothing to map first.

Each action below has run successfully on the live website. A site without a sign-in is ready as soon as you connect it. On one with a sign-in, Zomma confirms the actions on your own account first.

Don't see yours? [Connect any website or desktop app](https://docs.zommalabs.com/connect). Zomma works out its actions the first time.

<!-- portals -->

## For coding agents

The list needs no key. Call `list_ready_portals` and `get_ready_portal` on the public MCP server at `https://docs.zommalabs.com/api/v1/mcp`, or read it over HTTP.

```bash
curl -fsS https://docs.zommalabs.com/api/v1/ready-portals
curl -fsS https://docs.zommalabs.com/api/v1/ready-portals/fmcsa-safer
```

Your workspace has the same two tools. Pass an entry's `url` to `connect_portal` there, or to `zomma setup --url`, then pin its actions with `--action name@version`.
