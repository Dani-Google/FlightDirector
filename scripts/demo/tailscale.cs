// A stand-in for tailscale.exe, for the demo harness's phone shots only (lib.mjs compiles it into
// a demo's own folder and puts it first on that instance's PATH). It answers the three commands
// FlightDirector runs (apps/desktop/src/tailscale.ts) for a made-up tailnet name, and keeps the
// served port in a file beside it, so no real tailnet, login, or machine name is ever in a shot.
using System;
using System.IO;

class Tailscale
{
    const string Host = "demo-pc.tail0000.ts.net";

    static int Main(string[] args)
    {
        string state = Path.Combine(AppDomain.CurrentDomain.BaseDirectory, "serve-port.txt");
        string all = string.Join(" ", args);
        if (all == "serve status --json")
        {
            if (!File.Exists(state))
            {
                Console.WriteLine("{}");
                return 0;
            }
            string port = File.ReadAllText(state).Trim();
            Console.WriteLine("{\"Web\":{\"" + Host + ":8443\":{\"Handlers\":{\"/\":{\"Proxy\":\"http://127.0.0.1:" + port + "\"}}}}}");
            return 0;
        }
        const string local = "http://127.0.0.1:";
        if (args.Length == 4 && args[0] == "serve" && args[1] == "--bg" && args[2] == "--https=8443" && args[3].StartsWith(local))
        {
            File.WriteAllText(state, args[3].Substring(local.Length));
            return 0;
        }
        if (all == "serve --https=8443 off")
        {
            File.Delete(state);
            return 0;
        }
        Console.Error.WriteLine("The demo's stand-in tailscale knows only the three commands FlightDirector runs.");
        return 1;
    }
}
