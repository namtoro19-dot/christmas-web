from flask import Flask, render_template
import os

app = Flask(__name__)  # khởi tạo app


@app.route("/")  # khi người dùng truy cập vào trang chủ, hàm home sẽ được gọi và trả về trang HTML từ templates/index.html
def home():
    return render_template("index.html")


@app.route("/lab/3d")
def lab_3d():
    return render_template("lab_3d.html")


@app.route("/experience")
def experience():
    return render_template("experience.html")


if __name__ == "__main__":  # chạy sever Flask, lắng nghe trên tất cả các địa chỉ IP của máy chủ và sử dụng cổng được chỉ định trong biến môi trường PORT hoặc mặc định là 5000
    port = int(os.environ.get("PORT", 5000))
    app.run(host="0.0.0.0", port=port)  # cho phép các thiết bị khác trong cùng mạng có thể truy cập vào ứng dụng Flask thông qua địa chỉ IP của máy chủ và cổng đã chỉ định.

