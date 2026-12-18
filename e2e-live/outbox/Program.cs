using Microsoft.AspNetCore.DataProtection;
using Microsoft.Extensions.DependencyInjection;
using Npgsql;
using System.Text.Json;

// Local integration fixture only. Resolve one unexpired email for the disposable account.
var connection = new NpgsqlConnectionStringBuilder(Environment.GetEnvironmentVariable("UPPING_TEST_DB"));
if (connection.Host is not ("localhost" or "127.0.0.1") || args.Length != 2 ||
    !args[1].StartsWith("pw-test-") || !args[1].EndsWith("@upping.test"))
    throw new InvalidOperationException("A local test database and disposable recipient are required.");
await using var db = new NpgsqlConnection(connection.ConnectionString);
await db.OpenAsync();
await using var query = new NpgsqlCommand(
    "select payload from email_outbox where replacement_key = @key and expires_at > now()", db);
query.Parameters.AddWithValue("key", $"otp:{Guid.Parse(args[0]):N}:StaffReset");
var payload = (string)await query.ExecuteScalarAsync()!;
var services = new ServiceCollection();
var protection = services.AddDataProtection().SetApplicationName("Upping.Api");
if (Environment.GetEnvironmentVariable("UPPING_TEST_KEYS") is { Length: > 0 } path)
    protection.PersistKeysToFileSystem(new DirectoryInfo(path));
using var provider = services.BuildServiceProvider();
var protector = provider.GetRequiredService<IDataProtectionProvider>().CreateProtector("Upping.EmailOutbox.v1");
using var message = JsonDocument.Parse(protector.Unprotect(payload));
if (message.RootElement.GetProperty("Kind").GetString() != "staff_reset" ||
    message.RootElement.GetProperty("To").GetString() != args[1])
    throw new InvalidOperationException("Unexpected email.");
Console.Write(message.RootElement.GetProperty("Detail").GetString());
