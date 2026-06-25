import React from "react";
import LoginPage, { Logo, Password, Footer } from "@react-login-page/page6";
import LoginLogo from "react-login-page/logo-rect";

const SignInPage = () => {
  <LoginPage style={{ height: 690 }}>
    <Logo>
      <LoginLogo />
    </Logo>
    <Password visible={false} />
    <Footer>
      Not a member? <a href="#">Sign up now</a>
    </Footer>
  </LoginPage>;
};

export default SignInPage;
